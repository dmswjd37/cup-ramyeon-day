/**
 * 화면의 GenRank 수치와 링크 대상이 지금 GenRank 공식 API의 값과 같은지 확인하고 reports/genrank-mapping.md에 적는다.
 * 사용: npx tsx scripts/check-genrank-links.ts   (질문 수만큼 호출. 웹 페이지는 종류마다 1개만 요청한다)
 * GenRank.com은 자동 접속을 403으로 막는다. 막히면 우회하지 않고 그대로 적는다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { loadEnvConfig } from "@next/env";
import { createGenRankClientFromEnv } from "../src/lib/genrank/client";
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "../src/lib/genrank/links";
import { buildQuestionSnapshot, type QuestionSnapshot } from "../src/lib/genrank/snapshot";
import type { AppData } from "../src/lib/plan/types";

loadEnvConfig(process.cwd());
const data = JSON.parse(readFileSync("src/data/app-data.json", "utf8")) as AppData;

async function main() {
  const slugs = Object.keys(data.questions);
  const client = createGenRankClientFromEnv({ maxCalls: slugs.length + 5 });
  const live = new Map<string, QuestionSnapshot>();
  for (const slug of slugs) live.set(slug, buildQuestionSnapshot(await client.getQuestionResults(slug)));

  const problems: string[] = [];
  const same = (ok: boolean, message: string) => ok || problems.push(message);
  for (const [slug, q] of Object.entries(data.questions)) {
    const now = live.get(slug)!;
    same(now.weekStart === data.weekStart, `측정 주가 다름: ${slug} ${now.weekStart}`);
    same(now.status === "active" && now.text === q.text && now.answersLatest === q.answers, `질문의 상태·글·답변 수가 다름: ${slug}`);
    same(q.categories.every((c) => now.categories?.includes(c)), `카테고리가 다름: ${slug}`);
  }
  const owners = [...Object.values(data.products), ...data.brands.map((b) => ({ ...b, genrank: [{ name: b.name, slug: b.slug }], cupSize: undefined }))];
  const rows: string[] = [];
  let mentions = 0, notFirst = 0;
  for (const p of owners)
    for (const m of p.mentions) {
      mentions++;
      const list = live.get(m.slug)!.products;
      const count = (slug: string) => list.find((x) => x.slug === slug)?.answersLatest ?? 0;
      same(list.some((x) => x.slug === m.entity.slug && x.name === m.entity.name) && count(m.entity.slug) === m.answers, `수가 다름: ${p.name} ${m.slug} ${m.answers} ≠ ${count(m.entity.slug)}`);
      same(Math.max(...p.genrank.map((g) => count(g.slug))) === m.answers, `이은 이름 가운데 가장 큰 수가 아님: ${p.name} ${m.slug}`);
      const first = count(p.genrank[0].slug) === m.answers;
      if (!first) notFirst++;
      if (p.cupSize) rows.push(`| ${p.name} | [${data.questions[m.slug].text}](${genrankQuestionUrl(m.slug)}) | ${data.questions[m.slug].answers}개 중 ${m.answers}개 | [${m.entity.name}](${genrankEntityUrl(m.entity.slug)}) | ${first ? "" : `「${p.genrank[0].name}」은 ${count(p.genrank[0].slug)}개`} |`);
    }
  // 수를 내지 않은 이름도 링크가 있으므로 응답에 있는지 본다
  const answered = new Set([...live.values()].flatMap((q) => q.products.map((p) => p.slug)));
  const entities = new Set(owners.flatMap((p) => p.genrank.map((g) => g.slug)));
  const missing = [...entities].filter((s) => !answered.has(s));
  same(!missing.length, `API 응답에 없는 이름: ${missing.join(", ")}`);

  const pages = await Promise.all(
    [genrankQuestionUrl(slugs[0]), genrankEntityUrl(owners[0].genrank[0].slug), genrankCategoryUrl(data.questions[slugs[0]].categories[0])].map(async (url) => `${decodeURIComponent(url)} → ${(await fetch(url)).status}`),
  );
  const names = new Map(owners.flatMap((p) => p.genrank.map((g) => [g.slug, g.name] as const)));
  const linked = (slug: string) => owners.filter((p) => p.genrank.some((g) => g.slug === slug)).map((p) => (p.cupSize ? p.name : data.brands.some((b) => b.slug === slug) ? "브랜드 페이지" : "다음 끼니 메뉴"));
  const list = [...names].sort(([, a], [, b]) => a.localeCompare(b, "ko")).map(([slug, name]) => `| [${name}](${genrankEntityUrl(slug)}) | ${[...new Set(linked(slug))].join(", ")} |`);
  const asked = Object.entries(data.questions).map(([slug, q]) => `| [${q.text}](${genrankQuestionUrl(slug)}) | ${q.categories.map((c) => `[${c}](${genrankCategoryUrl(c)})`).join(", ")} |`);
  const summary = [
    `- 확인한 날: ${new Date().toISOString().slice(0, 10)}, 측정 주 ${data.weekStart}, API 호출 ${client.callCount}번`,
    `- 질문 ${slugs.length}개의 글·답변 수·카테고리, 이름 ${entities.size}개의 slug, 추천 수 ${mentions}개`,
    `- 첫 번째로 이은 이름과 다른 이름이 수를 낸 곳: ${notFirst}곳`,
    `- 다른 값: ${problems.length}개${problems.map((p) => `\n  - ${p}`).join("")}`,
  ];
  writeFileSync("reports/genrank-mapping.md", `# 추천 수와 GenRank 원문의 대응\n\n\`scripts/check-genrank-links.ts\`가 공식 API의 지금 값과 견줘 만든 기록이에요.\n\n${summary.join("\n")}\n\n## 컵라면의 모든 추천 수 (${rows.length}개)\n\n| 컵라면 | 질문 | 추천한 답변 | 그 수를 낸 이름 | 첫 번째 이름이었다면 |\n|---|---|---|---|---|\n${rows.join("\n")}\n\n## 질문 ${asked.length}개와 카테고리\n\n| 질문 | 카테고리 |\n|---|---|\n${asked.join("\n")}\n\n## 이름 ${list.length}개\n\n| GenRank 이름 | 이 서비스에서 이은 것 |\n|---|---|\n${list.join("\n")}\n`);
  console.log([...summary, ...pages].join("\n"));
  if (problems.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
