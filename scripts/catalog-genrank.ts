/**
 * GenRank 질문 목록(카테고리별)을 조회해 요리·레시피 관련 질문이 있는지 찾는다.
 * 원본 응답은 data/genrank/private/catalog/{날짜}/ 에만 저장(Git 제외). 키·응답 원문은 출력하지 않는다.
 * 사용: npx tsx scripts/catalog-genrank.ts [--budget=12] [--categories=키1,키2]
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { createGenRankClientFromEnv, type RawResponse } from "../src/lib/genrank/client";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root);
const COOK = /요리|레시피|해\s*먹|만들|자취|집밥|반찬|도시락|밀키트|간단|볶음|찌개|국|덮밥|샐러드|recipe|cook|meal|kitchen|home/i;

async function main() {
  const budget = Number(process.argv.find((a) => a.startsWith("--budget="))?.split("=")[1] ?? 12);
  const raws: RawResponse[] = [];
  const client = createGenRankClientFromEnv({ maxCalls: budget, onRaw: (r) => raws.push(r), onLog: (m) => console.log(m) });
  const dir = path.join(root, "data/genrank/private/catalog", new Date().toISOString().slice(0, 10));
  await mkdir(dir, { recursive: true });
  const only = process.argv.find((a) => a.startsWith("--categories="))?.split("=")[1]?.split(",");
  try {
    if (only) {
      // 지정한 카테고리의 질문 목록만(활성 질문 전부 출력)
      for (const key of only) {
        const r = await client.getCategoryQuestions(key, "ko");
        console.log(`\n[${key}] 질문 ${r.questions.length}/${r.total}`);
        for (const q of r.questions) console.log(`  ${q.status === "active" ? "" : `(${q.status}) `}${q.slug} | ${q.text} | 측정 ${q.weeks_measured ?? "?"}주`);
      }
      return;
    }
    const cats = (await client.listCategories("ko")) as { categories?: { key: string; name_ko?: string | null; level?: number | null; question_count?: number }[] };
    const list = cats.categories ?? [];
    console.log(`카테고리 ${list.length}개`);
    const food = list.filter((c) => /food|recipe|cook|meal|diet|kitchen|grocery|restaurant|delivery/i.test(c.key) || /음식|식품|요리|레시피|식단|식사|주방|배달|외식/.test(c.name_ko ?? ""));
    console.log("음식 관련 카테고리:", food.map((c) => `${c.key}(${c.name_ko ?? ""}${c.question_count != null ? `, 질문 ${c.question_count}` : ""})`).join(" | "));
    const top = food.filter((c) => (c.level ?? 1) <= 1 || !food.some((p) => c.key.startsWith(p.key + "-")));
    for (const c of top.slice(0, budget - 1)) {
      const r = await client.getCategoryQuestions(c.key, "ko");
      const hits = r.questions.filter((q) => COOK.test(`${q.text} ${q.slug}`));
      console.log(`\n[${c.key}] 질문 ${r.questions.length}/${r.total}`);
      for (const q of hits) console.log(`  ${q.status === "active" ? "" : `(${q.status}) `}${q.slug} | ${q.text}`);
    }
  } finally {
    await writeFile(path.join(dir, `${Date.now()}.json`), JSON.stringify(raws) + "\n");
    console.log(`\n호출 ${client.callCount}회, 원본 저장: data/genrank/private/catalog/`);
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
