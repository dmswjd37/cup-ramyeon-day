/**
 * 측정 주끼리 견주기. 갱신할 때마다 그 주의 요약(WeekSummary)을 data/refresh-log.json에 남기고, 다음 주가 오면 둘을 견준다.
 * 요약에는 이 서비스가 쓰는 이름의 답변 수와 공개 중인 영양값만 담는다(답변 원문, 모델별 결과, 쓰지 않는 이름은 없다).
 * 그때 쓴 연결(config)과 질문도 함께 남겨야 AI 추천이 바뀐 것과 우리가 연결을 바꾼 것을 가를 수 있다.
 */
import { createHash } from "node:crypto";
import type { WeeklySnapshot } from "../genrank/snapshot";
import { dailyReference } from "../nutrition/reference";
import { lowCalorieFinding, menuCounts, sizePairs, widestGap } from "../plan/discovery";
import type { ItemValues, ListChange, NewsCause, SizeHeadline, WeekNews } from "../plan/news";
import { displayName } from "../plan/recommend";
import type { AppData } from "../plan/types";
import type { BuildConfig } from "./build";

export interface WeekSummary {
  weekStart: string;
  /** 그 주에 받은 질문과 답변 수 */
  questions: Record<string, { text: string; answers: number }>;
  /** 연결해 둔 GenRank 이름 → 질문별 추천한 답변 수 */
  names: Record<string, Record<string, number>>;
  /** 그때의 연결: 컵·메뉴 이름 → GenRank 이름. 레시피는 고르는 규칙의 해시 */
  links: { cups: Record<string, string[]>; menus: Record<string, string[]>; recipeRules: string };
  cups: Record<string, ItemValues>;
  menus: Record<string, ItemValues>;
  recipes: string[];
  size: SizeHeadline | null;
  low: string[];
}

export function summarizeWeek(data: AppData, snap: WeeklySnapshot, config: BuildConfig): WeekSummary {
  if (snap.weekStart !== data.weekStart) throw new Error(`요약할 주가 다름: ${snap.weekStart}, ${data.weekStart}`);
  const links: WeekSummary["links"] = {
    cups: Object.fromEntries(config.cups.map((c) => [c.label, c.genrank])),
    menus: Object.fromEntries([...config.meal.products.map((p): [string, string[]] => [p.name, [p.name]]), ...config.meal.linked.groups.flatMap((g) => g.items.map((i): [string, string[]] => [i.name, [g.genrank]]))]),
    recipeRules: createHash("sha256").update(JSON.stringify(config.meal.recipeRules)).digest("hex").slice(0, 12),
  };
  const linked = new Set([...Object.values(links.cups), ...Object.values(links.menus)].flat());
  const names: WeekSummary["names"] = {};
  for (const q of snap.questions)
    for (const p of q.products)
      if (p.answersLatest > 0 && linked.has(p.name)) (names[p.name] ??= {})[q.slug] = Math.max(p.answersLatest, names[p.name]?.[q.slug] ?? 0);

  const pair = sizePairs(data)[0];
  let size: SizeHeadline | null = null;
  if (pair) {
    // 첫 화면의 발견(src/components/discovery.tsx)과 같은 기준
    const reference = dailyReference("female", "19-29");
    const gap = widestGap(menuCounts(data, pair.large, reference)!, menuCounts(data, pair.small, reference)!);
    size = { name: displayName(pair.names[0].name), large: pair.large.name, small: pair.small.name, style: gap.label, largeMenus: gap.a, smallMenus: gap.b };
  }
  return {
    weekStart: data.weekStart,
    questions: Object.fromEntries(snap.questions.map((q) => [q.slug, { text: q.text, answers: q.answersLatest }])),
    names,
    links,
    cups: Object.fromEntries(
      data.ramen.map((id) => {
        const { name, nutrition: n } = data.products[id];
        return [name, { foodCode: n!.foodCode, amount: `${n!.packageAmount}${n!.unit}`, sodiumMg: n!.perPackage!.sodiumMg!, energyKcal: n!.perPackage!.energyKcal }];
      }),
    ),
    menus: Object.fromEntries(
      data.meal.items.flatMap((i) => {
        if (i.recipe) return [];
        const code = i.id.startsWith("food:") ? i.id.slice(5) : (data.products[i.productId!]?.nutrition?.foodCode ?? "");
        return [[i.name, { foodCode: code, amount: i.amount ?? "", sodiumMg: i.values.sodiumMg!, energyKcal: i.values.energyKcal }]];
      }),
    ),
    recipes: data.meal.items.filter((i) => i.recipe).map((i) => i.id),
    size,
    low: (lowCalorieFinding(data)?.reversed ?? []).map((p) => p.name),
  };
}

const sameList = (a: string[], b: string[]) => [...a].sort().join("\n") === [...b].sort().join("\n");

/** 두 주에 모두 있고 묻는 말이 같은 질문 */
const sameQuestions = (a: WeekSummary, b: WeekSummary) => Object.keys(a.questions).filter((s) => b.questions[s]?.text === a.questions[s].text);

/** 한쪽(here)에만 있는 까닭 */
function cause(kind: "cups" | "menus", name: string, here: WeekSummary, other: WeekSummary): NewsCause {
  const [mine, theirs] = [here.links[kind][name], other.links[kind][name]];
  if (!mine || !theirs || !sameList(mine, theirs)) return "scope";
  const asked = (w: WeekSummary) => mine.flatMap((n) => Object.keys(w.names[n] ?? {}));
  if (asked(other).length) return "nutrition";
  const common = sameQuestions(here, other);
  return asked(here).some((s) => common.includes(s)) ? "genrank" : "scope";
}

function listChanges(kind: "cups" | "menus", prev: WeekSummary, next: WeekSummary): ListChange[] {
  const only = (a: WeekSummary, b: WeekSummary, change: ListChange["change"]) => Object.keys(a[kind]).filter((n) => !(n in b[kind])).map((name) => ({ name, change, cause: cause(kind, name, a, b) }));
  return [...only(next, prev, "in"), ...only(prev, next, "out")];
}

export function compareWeeks(prev: WeekSummary, next: WeekSummary): WeekNews {
  if (!(prev.weekStart < next.weekStart)) throw new Error(`견줄 수 없는 주: ${prev.weekStart} → ${next.weekStart}`);

  const common = sameQuestions(prev, next).filter((s) => prev.questions[s].answers === next.questions[s].answers);
  const linkedNames = (w: WeekSummary) => new Set([...Object.values(w.links.cups), ...Object.values(w.links.menus)].flat());
  const before = linkedNames(prev);
  const answers = [...linkedNames(next)]
    // 한쪽 주에 아예 나오지 않은 이름은 목록 변화에서 이미 말한다
    .filter((n) => before.has(n) && prev.names[n] && next.names[n])
    .flatMap((name) => common.map((question) => ({ name: displayName(name), question, total: next.questions[question].answers, before: prev.names[name][question] ?? 0, after: next.names[name][question] ?? 0 })))
    .filter((a) => a.before !== a.after)
    .sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before) || a.name.localeCompare(b.name, "ko"));

  const values = (["cups", "menus"] as const).flatMap((kind) =>
    Object.entries(next[kind]).flatMap(([name, after]) => {
      const old = prev[kind][name];
      // 식품코드가 다르면 값이 바뀐 것이 아니라 다른 제품으로 이은 것이다
      if (!old || old.foodCode !== after.foodCode) return [];
      const shown = (v: ItemValues) => [v.amount, Math.round(v.sodiumMg), v.energyKcal === null ? null : Math.round(v.energyKcal)].join("|");
      return shown(old) === shown(after) ? [] : [{ name: displayName(name), cup: kind === "cups", before: old, after }];
    }),
  );
  const added = next.recipes.filter((id) => !prev.recipes.includes(id)).length;
  const removed = prev.recipes.filter((id) => !next.recipes.includes(id)).length;
  // 고르는 규칙을 우리가 바꿨으면 DB가 달라진 것으로 적지 않는다
  const sameRules = prev.links.recipeRules === next.links.recipeRules;
  const low = { in: next.low.filter((n) => !prev.low.includes(n)), out: prev.low.filter((n) => !next.low.includes(n)) };
  return {
    weekStart: next.weekStart,
    previousWeek: prev.weekStart,
    cups: listChanges("cups", prev, next),
    menus: listChanges("menus", prev, next).map((m) => ({ ...m, name: displayName(m.name), source: displayName(((m.change === "in" ? next : prev).links.menus[m.name] ?? [m.name])[0]) })),
    recipes: sameRules ? { in: added, out: removed } : { in: 0, out: 0 },
    answers,
    values,
    size: JSON.stringify(prev.size) === JSON.stringify(next.size) ? null : { before: prev.size, after: next.size },
    low: low.in.length + low.out.length ? low : null,
  };
}

/** 비교 결과가 공개할 데이터와 맞는지 */
export function newsErrors(news: WeekNews, data: AppData): string[] {
  const errors: string[] = [];
  const bad = (cond: boolean, message: string) => cond && errors.push(`주간 비교: ${message}`);
  const sunday = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).getUTCDay() === 0;
  bad(news.weekStart !== data.weekStart, `측정 주가 데이터와 다름 ${news.weekStart}`);
  bad(!sunday(news.previousWeek) || news.previousWeek >= news.weekStart, `견준 주가 올바르지 않음 ${news.previousWeek}`);
  const listed = new Set(data.ramen.map((id) => data.products[id]?.name));
  const menus = new Set(data.meal.items.map((i) => displayName(i.name)));
  for (const [what, list, now] of [["컵라면", news.cups, listed], ["메뉴", news.menus, menus]] as const) {
    bad(new Set(list.map((x) => x.name)).size !== list.length, `${what}이 중복됨`);
    for (const x of list) bad((x.change === "in") !== now.has(x.name), `${what} 목록과 맞지 않음 ${x.name}`);
  }
  for (const a of news.answers) bad(a.before === a.after || Math.min(a.before, a.after) < 0 || Math.max(a.before, a.after) > a.total, `답변 수가 올바르지 않음 ${a.name}`);
  return errors;
}

/** 이번 데이터에 비교 결과를 붙이고, 다음에 견줄 요약을 돌려준다. 이전 주 요약이 없으면 비교하지 않는다(news: null) */
export function withNews(data: AppData, snap: WeeklySnapshot, config: BuildConfig, log: { current?: WeekSummary | null; previous?: WeekSummary | null }): { data: AppData; current: WeekSummary; previous: WeekSummary | null; problem: string | null } {
  const current = summarizeWeek(data, snap, config);
  // 같은 주를 다시 만들 때(--force, 연결 수정)는 그 전 주와 견준다
  const previous = [log.current, log.previous].find((w) => w && w.weekStart < current.weekStart) ?? null;
  const news = previous && compareWeeks(previous, current);
  const problem = news ? (newsErrors(news, data)[0] ?? null) : null;
  return { data: { ...data, news: problem ? null : news }, current, previous, problem };
}
