/**
 * 한 번의 갱신. 파일을 쓰지 않고 결과만 돌려준다. 저장은 검증과 테스트가 모두 끝난 뒤 store.ts가 한다.
 *  1) 질문 하나로 최신 측정 주를 확인한다. 지금 데이터와 같으면 여기서 끝난다(호출 1회).
 *  2) 새 주면 모든 질문을 받는다. 하나라도 실패하거나 주가 섞이면 쓰지 않는다.
 *  3) 영양값은 이미 확인해 공개한 값을 쓰고, 새로 필요한 것과 오래 확인하지 않은 것만 조회한다.
 *  4) 화면 데이터를 만들어 검증한다.
 */
import { createHash } from "node:crypto";
import { judge, notProductReason, queryVariants } from "../food/match";
import { NutritionApiError, searchFoods, type FoodItem } from "../food/nutrition";
import { GenRankError, type GenRankClient } from "../genrank/client";
import { CATEGORY_LABEL } from "../genrank/links";
import type { QuestionResult } from "../genrank/schema";
import { buildQuestionSnapshot, type QuestionSnapshot, type WeeklySnapshot } from "../genrank/snapshot";
import type { AppData, MealItem } from "../plan/types";
import { buildAppData, type BuildConfig } from "./build";
import { CallLimitError } from "./calls";
import { verifiedLookup, type Miss } from "./lookup";
import { dueTargets, recheck } from "./recheck";
import { compareRecipes, fetchRecipes } from "./recipes";
import { RefreshError, type FailureKind, type Outcome, type RefreshLog, type RefreshStatus } from "./types";
import { validateAppData } from "./validate";
import { withNews } from "./week";

export interface RefreshSettings {
  genrank: { maxCalls: number; reserveDaily: number; reserveMonthly: number };
  food: { maxCalls: number; recheckPerRun: number; recheckAfterDays: number; retryMissingAfterDays: number; newNames: number };
  recipes: { maxCalls: number; refreshAfterDays: number };
}

export interface RefreshDeps {
  genrank: Pick<GenRankClient, "getQuestionResults">;
  questions: { language: string; slugs: string[] };
  config: BuildConfig;
  settings: RefreshSettings;
  prior: { data: AppData; status: RefreshStatus; log: RefreshLog };
  food: { key: string; fetch: typeof fetch };
  recipes: { key: string; fetch: typeof fetch };
  now: () => Date;
  sleep?: (ms: number) => Promise<void>;
  /** 같은 주여도 모두 다시 받는다 */
  force?: boolean;
  /** 새 주가 있는지만 본다 */
  checkOnly?: boolean;
}

export const nameHash = (slug: string) => createHash("sha256").update(slug).digest("hex").slice(0, 10);
const day = (d: Date) => d.toISOString().slice(0, 10);
const daysBefore = (d: Date, n: number) => day(new Date(d.getTime() - n * 86_400_000));

function genrankFailure(e: unknown, slug: string): RefreshError {
  if (e instanceof CallLimitError) return new RefreshError("genrank-quota", e.message);
  if (!(e instanceof GenRankError)) return new RefreshError("unexpected", `질문 ${slug}: ${e instanceof Error ? e.message : String(e)}`);
  const kinds: Partial<Record<GenRankError["kind"], FailureKind>> = { auth: "genrank-auth", config: "genrank-auth", "quota-exceeded": "genrank-quota", "budget-exhausted": "genrank-quota", "invalid-response": "genrank-invalid", "not-found": "question-missing" };
  return new RefreshError(kinds[e.kind] ?? "genrank-unavailable", `질문 ${slug}: ${e.message}`);
}

const foodKind = (e: unknown): FailureKind => {
  if (e instanceof CallLimitError) return "food-quota";
  if (!(e instanceof NutritionApiError)) return "food-unavailable";
  return ({ quota: "food-quota", auth: "food-auth", invalid: "food-invalid", http: "food-unavailable" } as const)[e.kind];
};

export async function runRefresh(deps: RefreshDeps): Promise<Outcome> {
  const notes: string[] = [];
  try {
    return await refresh(deps, notes);
  } catch (e) {
    if (e instanceof RefreshError) return { outcome: "failed", kind: e.kind, message: e.message, notes };
    return { outcome: "failed", kind: "unexpected", message: e instanceof Error ? e.message : String(e), notes };
  }
}

async function refresh(deps: RefreshDeps, notes: string[]): Promise<Outcome> {
  const { prior, settings, questions } = deps;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = deps.now();
  const today = day(now);

  // 1) 측정 주 확인 + 2) 질문 수집
  const ask = async (slug: string): Promise<QuestionResult> => {
    try {
      return await deps.genrank.getQuestionResults(slug, { language: questions.language });
    } catch (e) {
      throw genrankFailure(e, slug);
    }
  };
  const first = await ask(questions.slugs[0]);
  const week = first.week_start;
  if (!week) return { outcome: "not-ready", reason: "완료된 측정 주가 없음", notes };
  // 응답이 늦으면 GenRank가 예전 답을 줄 수 있다. 더 오래된 주는 새 자료가 아니다
  if (week < prior.data.weekStart || (week === prior.data.weekStart && !deps.force)) return { outcome: "unchanged", weekStart: prior.data.weekStart, notes };
  if (deps.checkOnly) return { outcome: "not-ready", reason: `새 측정 주 ${week}가 있음(확인만 함)`, notes };

  const snapshots: QuestionSnapshot[] = [];
  for (const slug of questions.slugs) {
    const res = slug === questions.slugs[0] ? first : await ask(slug);
    if (res.question.status !== "active") throw new RefreshError("question-missing", `질문 ${slug}의 상태가 ${res.question.status}입니다. config/questions.json을 확인하세요.`);
    if (res.week_start !== week) return { outcome: "not-ready", reason: `질문마다 측정 주가 다름(${week}, ${slug}는 ${res.week_start}). 측정이 끝난 뒤 다시 확인`, notes };
    const q = buildQuestionSnapshot(res);
    const before = prior.data.questions[slug]?.answers ?? 0;
    if (q.answersLatest === 0 || q.answersLatest < before / 2) return { outcome: "not-ready", reason: `${slug}의 답변이 ${q.answersLatest}개뿐(지난번 ${before}개). 측정이 끝난 뒤 다시 확인`, notes };
    snapshots.push(q);
  }
  const snap: WeeklySnapshot = { weekStart: week, collectedAt: now.toISOString(), source: "GenRank API v2", questions: snapshots, failed: [] };
  notes.push(`GenRank ${week} 주 질문 ${snapshots.length}개`);

  // 3) 식약처 영양값
  const search = async (query: string): Promise<FoodItem[]> => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await searchFoods(deps.food.key, query, deps.food.fetch);
      } catch (e) {
        const retry = !(e instanceof CallLimitError) && (!(e instanceof NutritionApiError) || e.kind === "http");
        if (!retry || attempt >= 2) throw e;
        await sleep(1500 * 2 ** attempt);
      }
    }
  };
  const stale: RefreshStatus["stale"] = [];
  const answered: { query: string; items: FoodItem[] }[] = [];
  const due = dueTargets(prior.data, prior.log.foods, daysBefore(now, settings.food.recheckAfterDays), settings.food.recheckPerRun);
  try {
    for (const t of due) {
      if (answered.some((a) => a.query === t.query || (a.items.length < 100 && t.query.includes(a.query)))) continue;
      answered.push({ query: t.query, items: await search(t.query) });
    }
  } catch (e) {
    // 이미 확인해 둔 값이 있으므로 멈추지 않는다. 화면에는 다시 확인하지 못했다고 적는다
    stale.push("food");
    notes.push(`영양값 다시 확인 중단(${foodKind(e)}): 전에 확인한 값을 그대로 씀`);
  }
  const checked = recheck(prior.data, answered);
  if (checked.changes.length) notes.push(`영양값 변경 ${checked.changes.length}건: ${checked.changes.slice(0, 20).join(", ")}`);
  for (const h of Object.values(checked.held)) notes.push(`확인 필요: ${h.label} ${h.reason}`);

  let recipes: MealItem[] = prior.data.meal.items.filter((i) => i.recipe);
  let recipesCheckedAt = prior.status.recipesCheckedAt;
  if (day(new Date(recipesCheckedAt)) <= daysBefore(now, settings.recipes.refreshAfterDays)) {
    try {
      const fresh = await retry(() => fetchRecipes(deps.recipes.key, deps.config.meal.recipeRules, deps.recipes.fetch), sleep);
      if (fresh.length < recipes.length * 0.7) throw new Error(`쓸 수 있는 레시피가 ${recipes.length}개에서 ${fresh.length}개로 줄었습니다.`);
      const d = compareRecipes(recipes, fresh);
      notes.push(`레시피 추가 ${d.added}, 변경 ${d.changed}, 삭제 ${d.removed}`);
      recipes = fresh;
      recipesCheckedAt = now.toISOString();
    } catch (e) {
      stale.push("recipes");
      notes.push(`레시피 다시 확인 실패: 전에 확인한 레시피를 그대로 씀(${e instanceof Error ? e.message : String(e)})`);
    }
  }

  // 4) 만들기. 새로 필요한 영양값이 있으면 받아서 다시 만든다
  const listed = new Set(deps.config.meal.products.map((p) => p.name));
  const build = (fetched: FoodItem[], log?: (m: string) => void) => {
    const { foods, misses } = verifiedLookup(checked.data, fetched, listed);
    return { data: buildAppData({ snap, foods, recipes, config: deps.config, prior: prior.data, log }), misses };
  };
  const missing = { ...prior.log.missing };
  const fetched: FoodItem[] = [];
  const isNew = (m: Miss) => (missing[m.key] ?? "") <= daysBefore(now, settings.food.retryMissingAfterDays);
  try {
    for (const m of build([]).misses.filter(isNew)) {
      for (const q of m.queries) {
        fetched.push(...(await search(q)));
        if (!build(fetched).misses.some((x) => x.key === m.key)) break;
      }
      missing[m.key] = today;
    }
  } catch (e) {
    // 이번 주에 추천됐는데 영양값을 확인하지 못한 제품이 있으면 완전한 데이터가 아니다
    throw new RefreshError(foodKind(e), `새로 필요한 영양값을 받지 못함: ${e instanceof Error ? e.message : String(e)}`);
  }
  const { data: built, misses } = build(fetched, (m) => notes.push(m));
  const still = new Set(misses.map((m) => m.key));
  for (const k of Object.keys(missing)) if (missing[k] === today && !still.has(k)) delete missing[k];
  for (const c of [...new Set(Object.values(built.questions).flatMap((q) => q.categories))]) if (!CATEGORY_LABEL[c]) notes.push(`새 카테고리 ${c}: 이름(src/lib/genrank/links.ts)을 넣기 전에는 페이지를 만들지 않음`);

  // 이전 주와 견주기. 결과가 데이터와 맞지 않으면 비교만 빼고 새 데이터는 그대로 공개한다
  const { data, current, previous, problem } = withNews(built, snap, deps.config, prior.log);
  notes.push(problem ? `달라진 점을 싣지 않음: ${problem}` : previous ? `${previous.weekStart} 주와 견줌` : "견줄 이전 주가 없어 달라진 점을 만들지 않음");

  const review = await newNames(deps, snapshots, week, search, notes);

  const { errors, warnings } = validateAppData(data, prior.data);
  notes.push(...warnings);
  if (errors.length) throw new RefreshError("invalid-data", errors.slice(0, 10).join(" / "));

  const usedCodes = new Set([...Object.values(data.products).flatMap((p) => p.nutrition?.foodCode ?? []), ...data.meal.items.filter((i) => i.id.startsWith("food:")).map((i) => i.id.slice(5))]);
  const foods: RefreshLog["foods"] = {};
  const justChecked = new Set([...checked.checked, ...fetched.map((i) => i.foodCode)]);
  for (const c of [...usedCodes].sort()) if (justChecked.has(c) || prior.log.foods[c]) foods[c] = justChecked.has(c) ? today : prior.log.foods[c];
  const held = Object.fromEntries(Object.entries({ ...prior.log.held, ...checked.held }).filter(([c]) => usedCodes.has(c) && (checked.held[c] || !justChecked.has(c))));
  const status: RefreshStatus = {
    verifiedAt: deps.now().toISOString(),
    foodCheckedAt: justChecked.size ? now.toISOString() : prior.status.foodCheckedAt,
    held: Object.values(held).map((h) => h.label),
    recipesCheckedAt,
    stale,
    failure: null,
  };
  const seen = [...new Set([...prior.log.seen, ...snapshots.flatMap((q) => q.products.map((p) => nameHash(p.slug)))])].sort();
  return { outcome: "updated", data, status, log: { foods, missing, held, seen, review: [...review, ...prior.log.review].slice(0, 60), current, previous, runs: prior.log.runs }, notes };
}

async function retry<T>(run: () => Promise<T>, sleep: (ms: number) => Promise<void>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof CallLimitError) throw e;
    await sleep(3000);
    return run();
  }
}

/** 처음 나온 이름을 DB에서 찾아 검토 목록에만 적는다. GenRank 이름에는 컵·봉지 구분이 없어 자동으로 잇지 않는다 */
async function newNames(deps: RefreshDeps, snapshots: QuestionSnapshot[], week: string, search: (q: string) => Promise<FoodItem[]>, notes: string[]): Promise<RefreshLog["review"]> {
  const seen = new Set(deps.prior.log.seen);
  const configured = new Set([...deps.config.cups.flatMap((c) => c.genrank), ...deps.config.meal.products.map((p) => p.name), ...deps.config.meal.linked.groups.map((g) => g.genrank)]);
  const fresh = new Map<string, { name: string; slug: string; answers: number }>();
  for (const p of snapshots.flatMap((q) => q.products)) {
    if (p.answersLatest === 0 || seen.has(nameHash(p.slug)) || configured.has(p.name) || notProductReason(p.name)) continue;
    fresh.set(p.slug, { name: p.name, slug: p.slug, answers: Math.max(p.answersLatest, fresh.get(p.slug)?.answers ?? 0) });
  }
  const list = [...fresh.values()].sort((a, b) => b.answers - a.answers || a.name.localeCompare(b.name, "ko"));
  if (list.length) notes.push(`처음 나온 GenRank 이름 ${list.length}개(자동으로 넣지 않음, 많이 나온 ${Math.min(list.length, deps.settings.food.newNames)}개만 검토 목록에 적음)`);
  const review: RefreshLog["review"] = [];
  let canSearch = true;
  for (const p of list.slice(0, deps.settings.food.newNames)) {
    let candidates: string[] = [];
    let reason = "식약처 DB를 조회하지 못함";
    if (canSearch) {
      try {
        const m = judge(p.name, await search(queryVariants(p.name)[0] ?? p.name));
        candidates = m.items.slice(0, 4).map((i) => [i.foodCode, i.name, i.maker ?? "제조사 없음", i.weightRaw ?? "무게 없음"].join(" | "));
        reason = m.verdict === "exact" ? "이름이 같은 DB 항목이 있음. 컵·봉지와 규격을 사람이 확인" : m.verdict === "candidates" ? "비슷한 이름만 있음" : "DB에서 찾지 못함";
      } catch {
        canSearch = false;
      }
    }
    review.push({ week, ...p, reason, candidates });
  }
  return review;
}
