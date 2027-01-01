/**
 * 새 측정 주의 데이터를 받아 공개 데이터를 바꾼다. GitHub Actions(.github/workflows/refresh-data.yml)가 단계별로 부른다.
 *   collect --out=폴더 [--check-only] [--force]  API를 호출해 새 데이터를 폴더에만 만든다. 공개 데이터는 바꾸지 않는다
 *   apply   --out=폴더                           폴더의 새 데이터를 다시 검증하고 공개 데이터와 바꾼다
 *   fail    --out=폴더 --kind=종류               새 자료를 가져오지 못했다고 상태 파일에만 적는다
 *   clear   --out=폴더                           적어 둔 실패를 지운다(새 자료가 없는 것이 확인됐을 때)
 *   summary --out=폴더                           이번 실행의 결과와 호출 수
 * 키는 환경변수(GENRANK_API_KEY, TOUR_API_KEY, FOODSAFETY_API_KEY)에서만 읽고 출력하지 않는다.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { createGenRankClientFromEnv } from "../src/lib/genrank/client";
import { countedFetch, newCalls, redactor } from "../src/lib/refresh/calls";
import { loadBuildConfig, loadQuestions, readJson } from "../src/lib/refresh/config";
import { runRefresh, type RefreshSettings } from "../src/lib/refresh/run";
import { loadPublished, swap, type Published } from "../src/lib/refresh/store";
import { FAILURE_LABEL, type Calls, type FailureKind, type Outcome } from "../src/lib/refresh/types";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root, false, { info: () => {}, error: console.error });
const [command, ...args] = process.argv.slice(2);
const option = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const out = path.resolve(root, option("out") ?? ".refresh");
const keys = [process.env.GENRANK_API_KEY, process.env.TOUR_API_KEY, process.env.FOODSAFETY_API_KEY];
const redact = redactor(keys);
const say = (m: string) => console.log(redact(m));

const save = (file: string, value: unknown) => writeFileSync(path.join(out, file), redact(JSON.stringify(value)));
const load = async <T>(file: string, fallback: T): Promise<T> => {
  try {
    return JSON.parse(await readFile(path.join(out, file), "utf8")) as T;
  } catch {
    return fallback;
  }
};
type Result = { outcome: Outcome["outcome"]; weekStart: string; text: string; kind?: FailureKind; notes: string[] };

async function collect() {
  mkdirSync(out, { recursive: true });
  const [settings, config, questions, prior] = await Promise.all([readJson<RefreshSettings>(root, "config/refresh.json"), loadBuildConfig(root), loadQuestions(root), loadPublished(root)]);
  const calls = newCalls({ genrank: settings.genrank.maxCalls, food: settings.food.maxCalls, recipes: settings.recipes.maxCalls });
  const record = () => save("calls.json", calls);
  record();
  const missingKeys = ["GENRANK_API_KEY", "TOUR_API_KEY", "FOODSAFETY_API_KEY"].filter((k) => !process.env[k]?.trim());
  let result: Outcome;
  if (missingKeys.length) result = { outcome: "failed", kind: missingKeys.includes("GENRANK_API_KEY") ? "genrank-auth" : "food-auth", message: `키가 설정되지 않음: ${missingKeys.join(", ")}`, notes: [] };
  else
    result = await runRefresh({
      // 시간 초과와 재시도는 GenRank 클라이언트가 한다
      genrank: createGenRankClientFromEnv({ ...settings.genrank, maxRetries: 2, fetchImpl: countedFetch(calls.genrank, record, 30_000), onLog: say }),
      questions,
      config,
      settings,
      prior,
      food: { key: process.env.TOUR_API_KEY!.trim(), fetch: countedFetch(calls.food, record, 20_000) },
      recipes: { key: process.env.FOODSAFETY_API_KEY!.trim(), fetch: countedFetch(calls.recipes, record, 60_000) },
      now: () => new Date(),
      force: args.includes("--force"),
      checkOnly: args.includes("--check-only"),
    });
  const texts = {
    updated: () => "새 데이터를 만들고 검증을 통과했습니다.",
    unchanged: () => "새 측정 주가 아직 없습니다.",
    "not-ready": () => (result as { reason: string }).reason,
    failed: () => `${FAILURE_LABEL[(result as { kind: FailureKind }).kind]}: ${(result as { message: string }).message}`,
  };
  const weekStart = result.outcome === "updated" ? result.data.weekStart : prior.data.weekStart;
  const summary: Result = { outcome: result.outcome, weekStart, text: texts[result.outcome](), notes: result.notes, ...(result.outcome === "failed" ? { kind: result.kind } : {}) };
  if (result.outcome === "updated") {
    result.log.runs = [{ at: new Date().toISOString(), outcome: "updated", weekStart, calls }, ...result.log.runs].slice(0, 30);
    save("next.json", { data: result.data, status: result.status, log: result.log } satisfies Published);
  }
  save("result.json", summary);
  say(summary.text);
  for (const n of summary.notes) say(`- ${n}`);
  output({ outcome: summary.outcome, kind: summary.kind ?? "", week: weekStart, collected: result.outcome === "updated" ? result.data.collectedAt : "", clear: String(result.outcome === "unchanged" && prior.status.failure !== null) });
}

function output(values: Record<string, string>) {
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, Object.entries(values).map(([k, v]) => `${k}=${v}\n`).join(""));
}

async function setFailure(kind: FailureKind | null) {
  const { status, log } = await loadPublished(root);
  // 같은 실패가 이어지면 처음 적은 것을 둔다(같은 내용으로 다시 배포하지 않는다)
  if ((status.failure?.kind ?? null) === kind) return output({ changed: "false" });
  const at = new Date().toISOString();
  const calls = await load<Calls>("calls.json", newCalls({ genrank: 0, food: 0, recipes: 0 }));
  await swap(root, { status: { ...status, failure: kind && { at, kind } }, log: { ...log, runs: [{ at, outcome: kind ?? "recovered", weekStart: (await loadPublished(root)).data.weekStart, calls }, ...log.runs].slice(0, 30) } });
  output({ changed: "true" });
}

async function summary() {
  const r = await load<Result | null>("result.json", null);
  const calls = await load<Calls | null>("calls.json", null);
  const lines = [
    "## 데이터 갱신",
    r ? `**${r.text}** (데이터 기준 주 ${r.weekStart})` : "**수집을 끝내지 못했습니다.** 아래는 멈추기 전까지의 호출 수입니다.",
    "",
    "| API | 호출 시도 | 실패 | 상한 |",
    "|---|---|---|---|",
    ...(calls ? (Object.entries({ genrank: "GenRank", food: "식약처 영양성분", recipes: "식약처 레시피" }) as [keyof Calls, string][]).map(([k, n]) => `| ${n} | ${calls[k].attempts} | ${calls[k].failed} | ${calls[k].max} |`) : ["| 기록 없음 | | | |"]),
    "",
    ...(r?.notes ?? []).map((n) => `- ${n}`),
  ];
  const text = redact(lines.join("\n")) + "\n";
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  console.log(text);
}

async function main() {
  if (command === "collect") return collect();
  if (command === "apply") return swap(root, JSON.parse(await readFile(path.join(out, "next.json"), "utf8")) as Published);
  if (command === "clear") return setFailure(null);
  if (command === "summary") return summary();
  if (command === "fail") {
    const kind = option("kind") as FailureKind;
    if (!FAILURE_LABEL[kind]) throw new Error(`알 수 없는 실패 종류: ${kind}`);
    return setFailure(kind);
  }
  throw new Error("사용: refresh-data.ts collect|apply|fail|clear|summary");
}

main().catch((e) => {
  console.error(redact(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
