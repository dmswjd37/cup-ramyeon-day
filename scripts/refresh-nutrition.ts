/**
 * 화면에 쓰는 제품의 영양값을 식약처 영양 DB에서 다시 받아 빈 항목을 채운다(직접 실행할 때만, 자동 갱신 아님).
 * - 대상: src/data/app-data.json이 쓰는 식품코드. 같은 식품코드의 응답만 저장한다(이름이 같아도 코드가 다르면 쓰지 않는다).
 * - 예전에 그 코드를 찾은 검색어부터 다시 써서 호출을 줄이고, 못 찾은 것만 DB 식품명으로 찾는다.
 * - 오류나 한도 초과가 나면 멈추고 캐시를 바꾸지 않는다. 받은 응답은 임시 파일에 남아 다음 실행에서 이어 쓴다.
 * 사용: npx tsx scripts/refresh-nutrition.ts          (호출 없이 예상 횟수만)
 *       npx tsx scripts/refresh-nutrition.ts --run    (호출, 예산 --budget=150)
 */
import { appendFile, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { loadFoodCache } from "../src/lib/food/cache";
import { searchFoods, type FoodItem } from "../src/lib/food/nutrition";
import type { AppData } from "../src/lib/plan/types";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root, false, { info: () => {}, error: console.error });
const CACHE = path.join(root, "data/food/private/cache");
const OUT = path.join(CACHE, "refresh.json");
/** 받은 응답을 바로 적어 두는 곳(한 줄에 검색어 하나). 중간에 멈춰도 다시 부르지 않는다. 다 받으면 지운다 */
const PART = path.join(root, "data/food/private/refresh.partial.jsonl");
const RUN = process.argv.includes("--run");
const BUDGET = Number(process.argv.find((a) => a.startsWith("--budget="))?.split("=")[1] ?? 150);

async function main() {
  const app = JSON.parse(await readFile(path.join(root, "src/data/app-data.json"), "utf8")) as AppData;
  const target = new Map<string, string>();
  for (const p of Object.values(app.products)) if (p.nutrition) target.set(p.nutrition.foodCode, p.nutrition.dbName);
  for (const i of app.meal.items) if (i.db && i.id.startsWith("food:")) target.set(i.id.slice(5), i.db.name);

  const found = new Map<string, Set<string>>();
  for (const f of await readdir(CACHE)) {
    const c = JSON.parse(await readFile(path.join(CACHE, f), "utf8")) as { q: string; items: FoodItem[] };
    if (path.join(CACHE, f) === OUT) continue;
    for (const i of c.items) if (target.has(i.foodCode)) found.set(c.q, (found.get(c.q) ?? new Set()).add(i.foodCode));
  }
  // 한 번에 많이 나오는 검색어부터
  const left = new Set(target.keys());
  const queries: string[] = [];
  const gain = (q: string) => [...found.get(q)!].filter((c) => left.has(c)).length;
  while (left.size) {
    const q = [...found.keys()].sort((a, b) => gain(b) - gain(a))[0];
    if (!q || !gain(q)) break;
    queries.push(q);
    for (const c of found.get(q)!) left.delete(c);
  }
  console.log(`대상 식품코드 ${target.size}개, 예상 호출 ${queries.length}회(+ 못 찾은 것), 예산 ${BUDGET}회`);
  if (!RUN) return;

  const key = process.env.TOUR_API_KEY;
  if (!key) throw new Error("TOUR_API_KEY가 .env.local에 없습니다.");
  let calls = 0;
  const got = new Map<string, FoodItem>();
  const others = new Map<string, FoodItem>();
  const keep = (items: FoodItem[]) => {
    for (const i of items) (target.has(i.foodCode) ? got : others).set(i.foodCode, i);
  };
  const done = new Set<string>();
  for (const line of (await readFile(PART, "utf8").catch(() => "")).split("\n").filter(Boolean)) {
    const { q, items } = JSON.parse(line) as { q: string; items: FoodItem[] };
    done.add(q);
    keep(items);
  }
  if (done.size) console.log(`지난 실행에서 받은 검색어 ${done.size}개는 다시 부르지 않음`);
  const searchAll = async (list: string[]) => {
    const queue = [...new Set(list)].filter((q) => !done.has(q));
    let stop = false;
    const worker = async () => {
      for (let q = queue.shift(); q && !stop; q = queue.shift()) {
        try {
          if (calls >= BUDGET) throw new Error(`호출 예산 ${BUDGET}회를 다 썼습니다.`);
          calls++;
          const items = await searchFoods(key, q);
          await appendFile(PART, JSON.stringify({ q, items }) + "\n");
          keep(items);
          console.log(`${calls}회째 「${q}」 ${items.length}건, 확보 ${got.size}/${target.size}`);
        } catch (e) {
          stop = true;
          throw e;
        }
      }
    };
    const results = await Promise.allSettled(Array.from({ length: 6 }, worker));
    const failed = results.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
  };
  try {
    await searchAll(queries);
    // %가 든 검색어는 DB가 오류를 돌려준다
    await searchAll([...target].filter(([code]) => !got.has(code)).map(([, name]) => name.replace(/[%&#+?/\\]/g, " ").trim()));
  } catch (e) {
    console.log(`API 호출 ${calls}회에서 중단`);
    throw e;
  }

  const old = await loadFoodCache(CACHE);
  for (const [code, n] of got) {
    const o = old.get(code);
    if (!o) continue;
    if (o.name !== n.name || o.maker !== n.maker || o.basis !== n.basis || o.weightRaw !== n.weightRaw) console.log(`제품 정보 다름 ${code}: ${[o.name, o.maker, o.basis, o.weightRaw].join("|")} → ${[n.name, n.maker, n.basis, n.weightRaw].join("|")}`);
    for (const [k, x] of Object.entries(o.nutrients)) {
      const y = n.nutrients[k as keyof typeof n.nutrients];
      if (x !== null && x !== y) console.log(`값 바뀜 ${n.name} ${k}: ${x} → ${y} (DB 수정일 ${o.updatedAt} → ${n.updatedAt})`);
    }
  }
  for (const [code, name] of target) if (!got.has(code)) console.log(`찾지 못함: ${name}(${code})`);
  for (const o of others.values())
    for (const [code, name] of target) if (o.name === name && got.has(code) && (o.updatedAt ?? "") > (got.get(code)!.updatedAt ?? "")) console.log(`더 최근의 같은 이름: ${name} ${code} ${got.get(code)!.updatedAt} / ${o.foodCode} ${o.updatedAt} ${o.maker} ${o.weightRaw}`);
  await writeFile(OUT, JSON.stringify({ q: "(화면에 쓰는 제품 다시 받기)", fetchedAt: new Date().toISOString(), calls, items: [...got.values()] }));
  await rm(PART, { force: true });
  console.log(`API 호출 ${calls}회, 식품코드 ${got.size}/${target.size}개 저장`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
