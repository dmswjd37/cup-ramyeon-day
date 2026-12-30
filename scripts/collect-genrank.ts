/**
 * 상황 버튼 질문의 GenRank 최신 주 결과를 모은다.
 * - 원본 응답(답변 원문 포함)은 data/genrank/private/raw/{주}/ 에만 저장한다(공개 금지, Git 제외).
 * - 공개 스냅샷 data/genrank/public/snapshots/{주}.json 에는 답변 원문을 넣지 않는다: 질문 정보, 모델 목록, 제품별 이번 주 언급(답변 수·최고 순위), 최근 4주 언급 집계만.
 * 사용: npm run collect:genrank [-- --budget=30] [-- --only-missing]
 *   --only-missing: 최신 스냅샷에 없는 질문만 받아 같은 주 스냅샷에 합친다(주가 다르면 저장하지 않음)
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { createGenRankClientFromEnv, GenRankError, type RawResponse } from "../src/lib/genrank/client";
import { buildQuestionSnapshot, type WeeklySnapshot } from "../src/lib/genrank/snapshot";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root);

async function main() {
  const budget = Number(process.argv.find((a) => a.startsWith("--budget="))?.split("=")[1] ?? 30);
  const config = JSON.parse(await readFile(path.join(root, "config/questions.json"), "utf8")) as {
    language: string;
    buttons: { questions: string[] }[];
    mealQuestions?: { groups: { questions: string[] }[] };
  };
  const allSlugs = [...new Set([...config.buttons.flatMap((b) => b.questions), ...(config.mealQuestions?.groups.flatMap((g) => g.questions) ?? [])])];
  const onlyMissing = process.argv.includes("--only-missing");
  let base: WeeklySnapshot | null = null;
  if (onlyMissing) {
    const latest = JSON.parse(await readFile(path.join(root, "data/genrank/public/latest.json"), "utf8")) as { file: string };
    base = JSON.parse(await readFile(path.join(root, "data/genrank/public", latest.file), "utf8")) as WeeklySnapshot;
  }
  const have = new Set(base?.questions.map((q) => q.slug) ?? []);
  const slugs = allSlugs.filter((s) => !have.has(s));
  console.log(`대상 질문 ${slugs.length}개${onlyMissing ? ` (기존 ${have.size}개 제외)` : ""}`);
  const raws: RawResponse[] = [];
  const client = createGenRankClientFromEnv({ maxCalls: budget, onRaw: (r) => raws.push(r), onLog: (m) => console.log(m) });

  const questions: WeeklySnapshot["questions"] = [];
  const failed: { slug: string; reason: string }[] = [];
  for (const slug of slugs) {
    try {
      const res = await client.getQuestionResults(slug, { language: config.language });
      questions.push(buildQuestionSnapshot(res));
      console.log(`ok ${slug} (주 ${res.week_start}, 제품 ${res.entities.length})`);
    } catch (e) {
      const reason = e instanceof GenRankError ? `${e.kind}: ${e.message}` : String(e);
      failed.push({ slug, reason });
      console.log(`실패 ${slug}: ${reason}`);
      if (e instanceof GenRankError && (e.kind === "quota-exceeded" || e.kind === "budget-exhausted" || e.kind === "auth")) break;
    }
  }
  const weeks = [...new Set([...questions, ...(base?.questions ?? [])].map((q) => q.weekStart).filter(Boolean))];
  if (weeks.length !== 1) throw new Error(`질문마다 측정 주가 다릅니다: ${weeks.join(", ") || "없음"} — 저장하지 않습니다.`);
  const week = weeks[0]!;

  const rawDir = path.join(root, "data/genrank/private/raw", week);
  await mkdir(rawDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  await writeFile(path.join(rawDir, `${stamp}.json`), JSON.stringify(raws));

  const snapshot: WeeklySnapshot = {
    weekStart: week,
    collectedAt: new Date().toISOString(),
    source: "GenRank API v2 GET /questions/{slug}/results",
    questions: [...(base?.questions ?? []), ...questions],
    failed,
  };
  const pubDir = path.join(root, "data/genrank/public/snapshots");
  await mkdir(pubDir, { recursive: true });
  await writeFile(path.join(pubDir, `${week}.json`), JSON.stringify(snapshot, null, 1) + "\n");
  await writeFile(path.join(root, "data/genrank/public/latest.json"), JSON.stringify({ weekStart: week, file: `snapshots/${week}.json` }, null, 1) + "\n");
  console.log(`저장: 질문 ${questions.length}개, 실패 ${failed.length}개, 주 ${week}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
