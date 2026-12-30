/**
 * GenRank 제품 ↔ 식약처 영양 DB 자동 연결표 만들기 (사람 확인 전 초안).
 * - 대상: 최신 스냅샷에서 이번 주 답변에 나온 제품(기본). --all 이면 4주 합집합 전체.
 * - 조회 결과는 data/food/private/cache/ 에 조회어별로 저장(다시 돌릴 때 재호출 없음, Git 제외).
 * - 결과: data/food/links.auto.json (자동 판정), data/food/review.csv (사람 확인용).
 * 사용: npm run build:food-links [-- --all] [-- --budget=1500]
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { NutritionApiError, searchFoods, type FoodItem } from "../src/lib/food/nutrition";
import { isProductLine, judge, notProductReason, queryVariants, type MatchResult } from "../src/lib/food/match";
import type { WeeklySnapshot } from "../src/lib/genrank/snapshot";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root);
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}`));
const ALL = Boolean(arg("all"));
const BUDGET = Number(arg("budget=")?.split("=")[1] ?? 1500);
const CACHE = path.join(root, "data/food/private/cache");

let calls = 0;
async function cachedSearch(key: string, q: string): Promise<FoodItem[]> {
  const file = path.join(CACHE, createHash("sha1").update(q).digest("hex").slice(0, 16) + ".json");
  try {
    return (JSON.parse(await readFile(file, "utf8")) as { q: string; items: FoodItem[] }).items;
  } catch {}
  if (calls >= BUDGET) throw new NutritionApiError("quota", `이번 실행 호출 예산(${BUDGET}) 소진`);
  calls++;
  let items: FoodItem[] = [];
  for (let attempt = 0; ; attempt++) {
    try {
      items = await searchFoods(key, q);
      break;
    } catch (e) {
      if (e instanceof NutritionApiError && e.kind !== "http") throw e;
      if (attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  await writeFile(file, JSON.stringify({ q, fetchedAt: new Date().toISOString(), items }));
  return items;
}

interface LinkRow {
  id: string;
  name: string;
  questions: string[];
  answersLatest: number;
  status: "not-product" | "product-line" | "error" | MatchResult["verdict"];
  reason?: string;
  query?: string;
  makerAgrees?: boolean | null;
  items?: { foodCode: string; name: string; maker: string | null; category: string | null }[];
}

async function main() {
  const key = process.env.TOUR_API_KEY;
  if (!key) throw new Error("TOUR_API_KEY가 .env.local에 없습니다.");
  await mkdir(CACHE, { recursive: true });
  const latest = JSON.parse(await readFile(path.join(root, "data/genrank/public/latest.json"), "utf8")) as { file: string; weekStart: string };
  const snap = JSON.parse(await readFile(path.join(root, "data/genrank/public", latest.file), "utf8")) as WeeklySnapshot;

  const products = new Map<string, LinkRow>();
  for (const q of snap.questions)
    for (const p of q.products) {
      if (!ALL && p.answersLatest === 0) continue;
      const row = products.get(p.id) ?? { id: p.id, name: p.name, questions: [], answersLatest: 0, status: "none" as const };
      row.questions.push(q.slug);
      row.answersLatest = Math.max(row.answersLatest, p.answersLatest);
      products.set(p.id, row);
    }
  const rows = [...products.values()];
  console.log(`대상 제품 ${rows.length}개 (주 ${latest.weekStart}, ${ALL ? "4주 전체" : "이번 주 언급"})`);

  let stop: Error | null = null;
  let done = 0;
  const queue = [...rows];
  async function worker() {
    for (let row = queue.shift(); row && !stop; row = queue.shift()) {
      const np = notProductReason(row.name);
      if (np) {
        Object.assign(row, { status: "not-product", reason: np });
      } else if (isProductLine(row.name)) {
        Object.assign(row, { status: "product-line" });
      } else {
        let best: MatchResult = { verdict: "none", items: [], makerAgrees: null };
        let used: string | undefined;
        try {
          for (const q of queryVariants(row.name)) {
            const m = judge(row.name, await cachedSearch(key!, q));
            if (m.verdict === "exact" || (m.verdict === "candidates" && best.verdict === "none")) {
              best = m;
              used = q;
            }
            if (m.verdict === "exact") break;
          }
        } catch (e) {
          if (e instanceof NutritionApiError && (e.kind === "quota" || e.kind === "auth")) {
            stop = e;
            break;
          }
          Object.assign(row, { status: "error", reason: e instanceof Error ? e.message : String(e) });
          if (++done % 50 === 0) console.log(`${done}/${rows.length} (호출 ${calls})`);
          continue;
        }
        Object.assign(row, {
          status: best.verdict,
          query: used,
          makerAgrees: best.makerAgrees,
          items: best.items.map((i) => ({ foodCode: i.foodCode, name: i.name, maker: i.maker, category: i.category })),
        });
      }
      if (++done % 50 === 0) console.log(`${done}/${rows.length} (호출 ${calls})`);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  if (stop) console.log(`중단: ${(stop as Error).message} — 지금까지 결과만 저장합니다. 다시 실행하면 캐시에서 이어집니다.`);

  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const summary = { weekStart: latest.weekStart, scope: ALL ? "4w" : "latest", total: rows.length, exact: count("exact"), candidates: count("candidates"), none: count("none"), notProduct: count("not-product"), productLine: count("product-line"), error: count("error"), complete: !stop };
  rows.sort((a, b) => b.answersLatest - a.answersLatest || a.name.localeCompare(b.name, "ko"));
  await writeFile(
    path.join(root, "data/food/links.auto.json"),
    JSON.stringify({ $comment: "자동 판정 초안. 사람 확인 전에는 화면에서 '확인됨'으로 쓰지 않는다. 영양 DB: 식약처 식품영양성분DB정보(공공데이터포털 15127578).", generatedAt: new Date().toISOString(), summary, rows }, null, 1) + "\n",
  );
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = ["확인(O/X/번호),GenRank 제품,자동 판정,제조사 일치,영양 DB 후보(코드|이름|제조사),질문 수,이번 주 답변 수"];
  for (const r of rows.filter((r) => r.status === "exact" || r.status === "candidates"))
    csv.push(["", r.name, r.status === "exact" ? "이름 같음" : "후보", r.makerAgrees == null ? "" : r.makerAgrees ? "예" : "아니오", (r.items ?? []).map((i, n) => `${n + 1}) ${i.foodCode}|${i.name}|${i.maker ?? ""}`).join(" / "), r.questions.length, r.answersLatest].map(esc).join(","));
  await writeFile(path.join(root, "data/food/review.csv"), "\uFEFF" + csv.join("\n") + "\n");
  console.log(JSON.stringify(summary), `영양 DB 호출 ${calls}회`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
