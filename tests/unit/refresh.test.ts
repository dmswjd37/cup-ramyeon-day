import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { GenRankClient, GenRankError } from "@/lib/genrank/client";
import type { QuestionResult } from "@/lib/genrank/schema";
import { allPaths, brandPages, categoryPages, findCup } from "@/lib/pages/catalog";
import { lowCalorieFinding, sizePairs } from "@/lib/plan/discovery";
import { mealCard } from "@/lib/plan/meal-card";
import { hasNews } from "@/lib/plan/news";
import type { AppData, AppProduct } from "@/lib/plan/types";
import type { BuildConfig } from "@/lib/refresh/build";
import { CallLimitError, countedFetch, newCalls, redactor } from "@/lib/refresh/calls";
import { loadBuildConfig, loadQuestions } from "@/lib/refresh/config";
import { runRefresh, type RefreshDeps } from "@/lib/refresh/run";
import { FILES, loadPublished, swap } from "@/lib/refresh/store";
import type { Outcome, RefreshLog, RefreshStatus } from "@/lib/refresh/types";
import { validateAppData } from "@/lib/refresh/validate";
import { isOverdue, kst } from "@/lib/refresh/view";

const base = appData as unknown as AppData;
const NEW_WEEK = "2027-01-03";
const config: BuildConfig = await loadBuildConfig(".");
const questions = await loadQuestions(".");
const cupNamed = (d: AppData, name: string) => Object.values(d.products).find((p) => p.cupSize && p.name === name)!;

type Mention = { id: string; slug: string; name: string; answers: number };

/** 고정된 데이터를 GenRank 응답 모양으로 되돌린다. 실제 API는 부르지 않는다 */
function results(week: string, edit: (slug: string, list: Mention[]) => Mention[] = (_, l) => l): Map<string, QuestionResult> {
  const ids = new Map<string, Mention>();
  const put = (p: AppProduct) => p.genrank.forEach((g) => ids.set(g.slug, { id: p.cupSize ? (Object.values(base.products).find((x) => !x.cupSize && x.name === g.name)?.id ?? `id-${g.slug}`) : p.id, slug: g.slug, name: g.name, answers: 0 }));
  Object.values(base.products).forEach(put);
  return new Map(
    questions.slugs.map((slug) => {
      const found = new Map<string, Mention>();
      const add = (e: Mention, answers: number) => found.set(e.slug, { ...e, answers: Math.max(answers, found.get(e.slug)?.answers ?? 0) });
      for (const p of Object.values(base.products)) for (const m of p.mentions) if (m.slug === slug) for (const g of p.genrank) add(ids.get(g.slug)!, m.answers);
      for (const b of base.brands) for (const m of b.mentions) if (m.slug === slug) add({ id: `brand-${b.slug}`, slug: b.slug, name: b.name, answers: 0 }, m.answers);
      const list = edit(slug, [...found.values()]);
      const total = base.questions[slug]?.answers ?? 6;
      const responses = Array.from({ length: total }, (_, i) => ({ model_id: `m${i}`, measured_at: null, week_start: week, response_text: "비공개 답변 원문", status: "ok", citations: [], entities: list.filter((e) => e.answers > i).map((e) => ({ id: e.id, slug: e.slug, name: e.name, rank: 1, role: "answer" })) }));
      const q = base.questions[slug];
      return [slug, { question: { id: slug, slug, text: q?.text ?? slug, status: "active", region_id: null, intent: null, topic: null, categories: q?.categories ?? [] }, week_start: week, methodology_version: "7", models: [], responses, cells_4w: null, entities: list.map((e) => ({ id: e.id, slug: e.slug, name: e.name })) } as unknown as QuestionResult];
    }),
  );
}

type Row = Partial<Record<string, string | null>> & { FOOD_CD: string; FOOD_NM_KR: string };
const row = (p: AppProduct, over: Partial<Row> = {}): Row => {
  const n = p.nutrition!;
  const s = (x: number | null) => (x === null ? "" : String(x));
  return { FOOD_CD: n.foodCode, FOOD_NM_KR: n.dbName, DB_GRP_NM: "가공식품", FOOD_CAT1_NM: n.category, MAKER_NM: n.maker, SERVING_SIZE: `100${n.unit}`, Z10500: `${n.packageAmount}${n.unit}`, UPDATE_DATE: "2027-01-02", AMT_NUM1: s(n.per100.energyKcal), AMT_NUM3: s(n.per100.proteinG), AMT_NUM4: s(n.per100.fatG), AMT_NUM6: s(n.per100.carbG), AMT_NUM7: s(n.per100.sugarG), AMT_NUM8: s(n.per100.fiberG), AMT_NUM13: s(n.per100.sodiumMg), AMT_NUM23: s(n.per100.cholesterolMg), AMT_NUM24: s(n.per100.satFatG), AMT_NUM25: s(n.per100.transFatG), ...over };
};
const foodApi = (rows: Row[], asked: string[] = []): typeof fetch => async (input) => {
  const q = new URL(String(input)).searchParams.get("FOOD_NM_KR")!;
  asked.push(q);
  return new Response(JSON.stringify({ header: { resultCode: "00", resultMsg: "OK" }, body: { items: rows.filter((r) => r.FOOD_NM_KR.includes(q)) } }));
};

const status: RefreshStatus = { verifiedAt: "2026-12-31T00:00:00Z", foodCheckedAt: "2026-12-31T00:00:00Z", held: [], recipesCheckedAt: "2026-12-30T00:00:00Z", stale: [], failure: null };
/** 모든 식품코드를 방금 확인한 상태. due에 넣은 것만 오래됨 */
const log = (due: string[] = []): RefreshLog => {
  const codes = [...Object.values(base.products).flatMap((p) => p.nutrition?.foodCode ?? []), ...base.meal.items.filter((i) => i.id.startsWith("food:")).map((i) => i.id.slice(5))];
  return { foods: Object.fromEntries(codes.map((c) => [c, due.includes(c) ? "2026-11-01" : "2027-01-01"])), missing: { "menu:흰밥": "2027-01-01", "menu:더단백드링크딸기": "2027-01-01", "menu:더단백드링크카라멜": "2027-01-01" }, held: {}, seen: [], review: [], current: null, previous: null, runs: [] };
};

function setup(answers: Map<string, QuestionResult>, over: Partial<RefreshDeps> & { due?: string[]; food?: RefreshDeps["food"] } = {}) {
  const asked: string[] = [];
  const { due, ...rest } = over;
  const deps: RefreshDeps = {
    genrank: {
      getQuestionResults: async (slug) => {
        asked.push(slug);
        return answers.get(slug)! as never;
      },
    },
    questions,
    config,
    settings: { genrank: { maxCalls: 30, reserveDaily: 0, reserveMonthly: 0 }, food: { maxCalls: 150, recheckPerRun: 40, recheckAfterDays: 14, retryMissingAfterDays: 28, newNames: 20 }, recipes: { maxCalls: 6, refreshAfterDays: 28 } },
    prior: { data: base, status, log: log(due) },
    food: { key: "food-key", fetch: foodApi([]) },
    recipes: { key: "recipe-key", fetch: async () => new Response("", { status: 500 }) },
    now: () => new Date("2027-01-03T03:00:00Z"),
    sleep: async () => {},
    ...rest,
  };
  return { deps, asked };
}
function updated(o: Outcome) {
  if (o.outcome !== "updated") throw new Error(JSON.stringify(o));
  return o;
}

describe("측정 주 확인", () => {
  it("같은 주면 질문 하나만 확인하고 끝낸다", async () => {
    const { deps, asked } = setup(results(base.weekStart));
    expect(await runRefresh(deps)).toMatchObject({ outcome: "unchanged", weekStart: base.weekStart });
    expect(asked).toHaveLength(1);
  });
  it("더 오래된 주가 오면 바꾸지 않는다", async () => {
    expect((await runRefresh(setup(results("2026-12-20")).deps)).outcome).toBe("unchanged");
  });
  it("확인만 하기: 새 주가 있어도 한 번만 부른다", async () => {
    const { deps, asked } = setup(results(NEW_WEEK), { checkOnly: true });
    expect((await runRefresh(deps)).outcome).toBe("not-ready");
    expect(asked).toHaveLength(1);
  });
  it("새 주면 모든 질문을 한 번씩만 받고, 답변 원문은 결과에 없다", async () => {
    const { deps, asked } = setup(results(NEW_WEEK));
    const o = updated(await runRefresh(deps));
    expect([...asked].sort()).toEqual([...questions.slugs].sort());
    expect(o.data.weekStart).toBe(NEW_WEEK);
    expect(o.data.ramen).toHaveLength(base.ramen.length);
    expect(JSON.stringify(o)).not.toContain("비공개");
    expect(o.status.failure).toBeNull();
  });
  it("질문마다 주가 다르거나 답변이 덜 모였으면 기다린다", async () => {
    const mixed = results(NEW_WEEK);
    mixed.set(questions.slugs[3], results(base.weekStart).get(questions.slugs[3])!);
    expect((await runRefresh(setup(mixed).deps)).outcome).toBe("not-ready");
    const few = results(NEW_WEEK);
    const q = few.get(questions.slugs[1])!;
    few.set(questions.slugs[1], { ...q, responses: q.responses.slice(0, 1) });
    expect((await runRefresh(setup(few).deps)).outcome).toBe("not-ready");
  });
});

describe("추천 수의 출처", () => {
  it("이름이 여럿인 컵은 질문마다 가장 큰 수를 낸 이름을 출처로 적는다", async () => {
    const cup = cupNamed(base, "진라면컵 매운맛");
    const [first, second] = cup.genrank;
    const slug = cup.mentions[0].slug;
    const made = async (a: number, b: number) => {
      const next = updated(await runRefresh(setup(results(NEW_WEEK, (s, l) => (s === slug ? [...l.filter((m) => m.slug !== first.slug && m.slug !== second.slug), ...[{ ...first, id: "a", answers: a }, { ...second, id: "b", answers: b }].map((m) => ({ ...m, id: l.find((x) => x.slug === m.slug)?.id ?? m.id }))] : l))).deps));
      return cupNamed(next.data, cup.name).mentions.find((m) => m.slug === slug);
    };
    expect(await made(1, 3)).toMatchObject({ answers: 3, entity: second });
    expect(await made(4, 3)).toMatchObject({ answers: 4, entity: first });
  });
});

describe("GenRank 실패 구분", () => {
  const failing = (kind: GenRankError["kind"], at = 5) => {
    const answers = results(NEW_WEEK);
    let n = 0;
    return setup(answers, { genrank: { getQuestionResults: async (slug) => { if (++n === at) throw new GenRankError(kind, "실패"); return answers.get(slug)! as never; } } }).deps;
  };
  it.each([["auth", "genrank-auth"], ["quota-exceeded", "genrank-quota"], ["budget-exhausted", "genrank-quota"], ["timeout", "genrank-unavailable"], ["unavailable", "genrank-unavailable"], ["invalid-response", "genrank-invalid"], ["not-found", "question-missing"]] as const)("%s → %s, 일부만 받은 결과는 쓰지 않는다", async (kind, expected) => {
    const o = await runRefresh(failing(kind));
    expect(o).toMatchObject({ outcome: "failed", kind: expected });
    expect(o).not.toHaveProperty("data");
  });
  it("측정이 끝난(retired) 질문은 사람이 확인하게 한다", async () => {
    const answers = results(NEW_WEEK);
    const q = answers.get(questions.slugs[2])!;
    answers.set(questions.slugs[2], { ...q, question: { ...q.question, status: "retired" } });
    expect(await runRefresh(setup(answers).deps)).toMatchObject({ outcome: "failed", kind: "question-missing" });
  });
});

describe("주간 비교와 갱신", () => {
  const WEEK3 = "2027-01-10";
  const later = (o: Extract<Outcome, { outcome: "updated" }>, answers: Map<string, QuestionResult>, over: Partial<RefreshDeps> = {}) =>
    setup(answers, { prior: { data: o.data, status: o.status, log: o.log }, now: () => new Date("2027-01-10T03:00:00Z"), ...over }).deps;
  const jin = cupNamed(base, "진짬뽕컵").genrank.map((g) => g.name);
  const noJin = (week: string) => results(week, (_, l) => l.filter((e) => !jin.includes(e.name)));

  it("이전 주 요약이 없으면 달라진 점을 만들지 않고, 다음 주를 위한 요약만 남긴다", async () => {
    const o = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    expect(o.data.news).toBeNull();
    expect(o.log).toMatchObject({ current: { weekStart: NEW_WEEK }, previous: null });
    expect(o.notes).toContain("견줄 이전 주가 없어 달라진 점을 만들지 않음");
    expect(JSON.stringify(o.log)).not.toContain("비공개");
  });
  it("두 주가 모이면 견주고, 같은 주를 다시 받아도 그 전 주와 견준다", async () => {
    const first = updated(await runRefresh(setup(noJin(NEW_WEEK)).deps));
    const second = updated(await runRefresh(later(first, results(WEEK3))));
    expect(second.data.news).toMatchObject({ weekStart: WEEK3, previousWeek: NEW_WEEK });
    expect(second.data.news!.cups).toContainEqual({ name: "진짬뽕컵", change: "in", cause: "genrank" });
    expect(validateAppData(second.data, first.data).errors).toEqual([]);
    const again = updated(await runRefresh(later(second, results(WEEK3), { force: true })));
    expect(again.data.news).toEqual(second.data.news);
    expect(again.log.previous!.weekStart).toBe(NEW_WEEK);
  });
  it("컵이 추천에서 빠지면 지난 추천 페이지와 함께 알린다. 같은 결과면 달라진 점이 없다", async () => {
    const first = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    const gone = updated(await runRefresh(later(first, noJin(WEEK3))));
    expect(gone.data.news!.cups).toContainEqual({ name: "진짬뽕컵", change: "out", cause: "genrank" });
    expect(findCup(gone.data, "진짬뽕컵")!.lastRecommended).toBe(NEW_WEEK);
    const same = updated(await runRefresh(later(first, results(WEEK3))));
    expect(hasNews(same.data.news!)).toBe(false);
  });
  it("실패하거나 새 주가 없으면 결과가 없어 전에 공개한 비교가 그대로 남는다", async () => {
    const first = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    for (const o of [await runRefresh(later(first, results(NEW_WEEK))), await runRefresh(later(first, results(WEEK3), { genrank: { getQuestionResults: async () => { throw new GenRankError("unavailable", "실패"); } } }))]) expect(o).not.toHaveProperty("data");
  });
  it("주가 바뀌면 저장하는 식판 그림의 출처도 새 주다", async () => {
    const o = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    const ramen = o.data.products[o.data.ramen[0]];
    const main = o.data.meal.items.find((i) => i.bowl)!;
    const fit = { ok: true, sodiumExcessMg: 0, over: [], balanced: 0, unknown: [], portion: [] };
    expect(mealCard({ ramen, meal: { main, base: null, side: null }, fit, weekStart: o.data.weekStart, label: (s) => s }).sources[0]).toContain(`${NEW_WEEK} 주`);
  });
});

describe("추천이 바뀐 주", () => {
  const without = (...names: string[]) => results(NEW_WEEK, (_, l) => l.filter((e) => !names.includes(e.name)));
  it("추천되지 않은 컵은 목록에서 빠지고, 주소와 마지막 추천 주가 남는다", async () => {
    const jin = cupNamed(base, "진짬뽕컵");
    const o = updated(await runRefresh(setup(without(...jin.genrank.map((g) => g.name))).deps));
    const now = findCup(o.data, "진짬뽕컵")!;
    expect(o.data.ramen).not.toContain(now.id);
    expect(o.data.resting).toContain(now.id);
    expect(now).toMatchObject({ mentions: [], lastRecommended: base.weekStart, genrank: jin.genrank, nutrition: jin.nutrition });
    // 그다음 주에도 추천이 없으면 마지막 추천 주는 그대로다
    const next = results("2027-01-10", (_, l) => l.filter((e) => !jin.genrank.some((g) => g.name === e.name)));
    const again = updated(await runRefresh(setup(next, { prior: { data: o.data, status: o.status, log: o.log }, now: () => new Date("2027-01-10T03:00:00Z") }).deps));
    expect(findCup(again.data, "진짬뽕컵")!.lastRecommended).toBe(base.weekStart);
    // 다시 추천되면 목록으로 돌아온다
    const back = updated(await runRefresh(setup(results("2027-01-10"), { prior: { data: o.data, status: o.status, log: o.log }, now: () => new Date("2027-01-10T03:00:00Z") }).deps));
    expect(back.data.ramen).toContain(now.id);
    expect(back.data.products[now.id].lastRecommended).toBeUndefined();
  });
  it("발견 결과와 주소 목록을 새 데이터로 다시 계산한다", async () => {
    const shin = cupNamed(base, "신라면 큰사발");
    const o = updated(await runRefresh(setup(without(...shin.genrank.map((g) => g.name))).deps));
    expect(sizePairs(o.data).length).toBe(sizePairs(base).length - 1);
    expect(lowCalorieFinding(o.data)!.listed).toBe(o.data.ramen.length);
    expect(o.data.insight).toBeNull(); // 손으로 센 지난주 숫자를 새 주의 결과로 쓰지 않는다
    // 비교 페이지와 컵 페이지 주소는 남는다
    for (const p of allPaths(base).filter((x) => x.startsWith("/ramen") || x.startsWith("/brands"))) expect(allPaths(o.data)).toContain(p);
    expect(brandPages(o.data).find((b) => b.name === "농심 신라면")!.mentions).toEqual([]);
  });
  it("추천 답변 수가 새 값으로 바뀐다", async () => {
    const shin = cupNamed(base, "신라면 큰사발");
    const o = updated(await runRefresh(setup(results(NEW_WEEK, (_, l) => l.map((e) => (e.name === shin.genrank[0].name ? { ...e, answers: 1 } : e)))).deps));
    expect(cupNamed(o.data, "신라면 큰사발").mentions.every((m) => m.answers === 1)).toBe(true);
  });
  it("처음 나온 이름은 자동으로 넣지 않고 DB 후보와 함께 검토 목록에 적는다", async () => {
    const slug = questions.slugs[0];
    const shin = cupNamed(base, "신라면 큰사발");
    const answers = results(NEW_WEEK, (s, l) => (s === slug ? [...l, { id: "new", slug: "새라면", name: "새라면", answers: 3 }, { id: "store", slug: "gs25", name: "GS25", answers: 3 }] : l));
    const known = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    const o = updated(await runRefresh(setup(answers, { prior: { data: base, status, log: { ...log(), seen: known.log.seen } }, food: { key: "k", fetch: foodApi([row(shin, { FOOD_CD: "NEW", FOOD_NM_KR: "새라면", Z10500: "120g" })]) } }).deps));
    expect(o.log.review).toHaveLength(1);
    expect(o.log.review[0]).toMatchObject({ name: "새라면", answers: 3, week: NEW_WEEK });
    expect(o.log.review[0].candidates[0]).toContain("NEW | 새라면");
    expect(Object.values(o.data.products).some((p) => p.name === "새라면")).toBe(false);
    expect(JSON.stringify(o.log)).not.toContain("gs25");
  });
  it("이름을 정하지 않은 새 카테고리는 페이지를 만들지 않는다", () => {
    const d = structuredClone(base);
    Object.values(d.questions)[0].categories.push("products-new");
    expect(categoryPages(d).some((c) => c.key === "products-new")).toBe(false);
  });
});

describe("영양값", () => {
  const shin = cupNamed(base, "신라면 큰사발");
  const code = shin.nutrition!.foodCode;
  const with_ = (over: Partial<Row>, extra: Row[] = []) => setup(results(NEW_WEEK), { due: [code], food: { key: "k", fetch: foodApi([row(shin, over), ...extra]) } }).deps;
  const cupIn = (o: ReturnType<typeof updated>) => cupNamed(o.data, "신라면 큰사발").nutrition!;

  it("확인한 지 오래된 것만 조회한다", async () => {
    const asked: string[] = [];
    const { deps } = setup(results(NEW_WEEK), { due: [code], food: { key: "k", fetch: foodApi([row(shin)], asked) } });
    const known = updated(await runRefresh(setup(results(NEW_WEEK)).deps)).log.seen;
    deps.prior.log.seen = known;
    const o = updated(await runRefresh(deps));
    expect(asked).toEqual([shin.nutrition!.dbName]);
    expect(o.log.foods[code]).toBe("2027-01-03");
    expect(cupIn(o).perPackage).toEqual(shin.nutrition!.perPackage);
  });
  it("같은 제품의 작은 변경은 반영하고 적는다", async () => {
    const o = updated(await runRefresh(with_({ AMT_NUM13: String(shin.nutrition!.per100.sodiumMg! + 50) })));
    expect(cupIn(o).per100.sodiumMg).toBe(shin.nutrition!.per100.sodiumMg! + 50);
    expect(cupIn(o).updatedAt).toBe("2027-01-02");
    expect(o.notes.join()).toContain("영양값 변경");
  });
  it("DB에서 빈 값이 되면 0이 아니라 null", async () => {
    const o = updated(await runRefresh(with_({ AMT_NUM7: "" })));
    expect(cupIn(o).per100.sugarG).toBeNull();
    expect(cupIn(o).perPackage!.sugarG).toBeNull();
  });
  it.each([
    ["나트륨이 크게 바뀜", { AMT_NUM13: "13" }],
    ["나트륨이 없어짐", { AMT_NUM13: "" }],
    ["음수", { AMT_NUM4: "-3" }],
    ["무게가 바뀜", { Z10500: "80g" }],
    ["제조사가 바뀜", { MAKER_NM: "다른회사" }],
    ["이름이 없어짐", { FOOD_NM_KR: "신라면큰사발면 한정판" }],
  ])("%s → 전에 확인한 값을 두고 확인 필요로 남긴다", async (_, over) => {
    const o = updated(await runRefresh(with_(over)));
    expect(cupIn(o)).toEqual(shin.nutrition);
    expect(o.status.held).toEqual(["신라면 큰사발"]);
    expect(o.log.held[code].reason).not.toBe("");
  });
  it("같은 이름의 다른 식품코드가 새로 등록되면 자동으로 바꾸지 않는다", async () => {
    const o = updated(await runRefresh(with_({ UPDATE_DATE: "2026-01-01" }, [row(shin, { FOOD_CD: "OTHER", AMT_NUM13: "900", UPDATE_DATE: "2027-01-02" })])));
    expect(cupIn(o)).toEqual(shin.nutrition);
    expect(o.log.held[code].reason).toContain("OTHER");
  });
  it("다시 확인하다 실패하면 확인해 둔 값을 쓰고 그렇게 적는다", async () => {
    const o = updated(await runRefresh(setup(results(NEW_WEEK), { due: [code], food: { key: "k", fetch: async () => new Response("", { status: 503 }) } }).deps));
    expect(o.status.stale).toContain("food");
    expect(o.status.foodCheckedAt).toBe(status.foodCheckedAt);
    expect(cupIn(o)).toEqual(shin.nutrition);
    expect(o.log.foods[code]).toBe("2026-11-01"); // 다음에 다시 확인한다
  });

  // 확인해 둔 데이터에 없는 컵: 캐시가 없는 처음 실행이나 새로 config에 넣은 제품
  const firstRun = () => {
    const d = structuredClone(base);
    d.ramen = d.ramen.filter((id) => id !== shin.id);
    delete d.products[shin.id];
    return { data: d, status, log: log() };
  };
  it("확인해 둔 값이 없으면 DB에서 이름·분류가 같은 것을 찾아 넣는다", async () => {
    const o = updated(await runRefresh(setup(results(NEW_WEEK), { prior: firstRun(), food: { key: "k", fetch: foodApi([row(shin, { UPDATE_DATE: shin.nutrition!.updatedAt })]) } }).deps));
    expect(cupIn(o)).toMatchObject({ foodCode: code, perPackage: shin.nutrition!.perPackage });
  });
  it("봉지라면만 있으면 컵으로 잇지 않고, 한동안 다시 찾지 않는다", async () => {
    const asked: string[] = [];
    const food = { key: "k", fetch: foodApi([row(shin, { FOOD_NM_KR: "신라면큰사발면 봉지" })], asked) };
    const o = updated(await runRefresh(setup(results(NEW_WEEK), { prior: firstRun(), food }).deps));
    expect(cupNamed(o.data, "신라면 큰사발")).toBeUndefined();
    const key = `cup:${shin.nutrition!.dbName}`;
    expect(o.log.missing[key]).toBe("2027-01-03");
    asked.length = 0;
    await runRefresh(setup(results("2027-01-10"), { prior: { data: o.data, status: o.status, log: o.log }, food, now: () => new Date("2027-01-10T03:00:00Z") }).deps);
    expect(asked).not.toContain(shin.nutrition!.dbName);
  });
  it.each([
    [async () => new Response("", { status: 500 }), "food-unavailable"],
    [async () => new Response("LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR"), "food-quota"],
    [async () => new Response("SERVICE_KEY_IS_NOT_REGISTERED_ERROR"), "food-auth"],
    [async () => new Response(JSON.stringify({ header: 1 })), "food-invalid"],
    [async () => { throw new CallLimitError("상한"); }, "food-quota"],
  ] as [typeof fetch, string][])("새로 필요한 영양값을 받지 못하면 공개하지 않는다 (%#: %s)", async (fetchImpl, kind) => {
    expect(await runRefresh(setup(results(NEW_WEEK), { prior: firstRun(), food: { key: "k", fetch: fetchImpl } }).deps)).toMatchObject({ outcome: "failed", kind });
  });
});

describe("레시피", () => {
  const recipes = base.meal.items.filter((i) => i.recipe);
  const old = { data: base, status: { ...status, recipesCheckedAt: "2026-11-01T00:00:00Z" }, log: log() };
  const rows = recipes.map((r) => ({ RCP_SEQ: r.id.slice(7), RCP_NM: r.name, RCP_PAT2: config.meal.recipeRules[r.slot as "main" | "side"].type, RCP_WAY2: r.recipe!.way, RCP_PARTS_DTLS: r.recipe!.ingredients.replaceAll(" / ", "\n"), INFO_ENG: String(r.values.energyKcal), INFO_CAR: String(r.values.carbG), INFO_PRO: String(r.values.proteinG), INFO_FAT: String(r.values.fatG), INFO_NA: String(r.values.sodiumMg), ...Object.fromEntries(r.recipe!.steps.map((s, i) => [`MANUAL${String(i + 1).padStart(2, "0")}`, s])) }));
  const api = (list: object[]): typeof fetch => async () => new Response(JSON.stringify({ COOKRCP01: { total_count: String(list.length), RESULT: { CODE: "INFO-000" }, row: list } }));
  it("확인할 때가 되기 전에는 부르지 않는다", async () => {
    let n = 0;
    updated(await runRefresh(setup(results(NEW_WEEK), { recipes: { key: "k", fetch: async () => { n++; return new Response(""); } } }).deps));
    expect(n).toBe(0);
  });
  it("때가 되면 추가·변경을 반영한다", async () => {
    const changed = [{ ...rows[0], RCP_NM: "이름이 바뀐 요리" }, ...rows.slice(1), { ...rows[1], RCP_SEQ: "99999" }];
    const o = updated(await runRefresh(setup(results(NEW_WEEK), { prior: old, recipes: { key: "k", fetch: api(changed) } }).deps));
    expect(o.notes.join()).toMatch(/레시피 추가 1, 변경 [1-9]/);
    expect(o.data.meal.items.some((i) => i.name === "이름이 바뀐 요리")).toBe(true);
    expect(o.status.recipesCheckedAt).toBe("2027-01-03T03:00:00.000Z");
  });
  it.each([["실패", async () => new Response("", { status: 500 })], ["크게 줄어듦", api(rows.slice(0, 20))]] as [string, typeof fetch][])("%s → 전에 확인한 레시피를 쓴다", async (_, fetchImpl) => {
    const o = updated(await runRefresh(setup(results(NEW_WEEK), { prior: old, recipes: { key: "k", fetch: fetchImpl } }).deps));
    expect(o.data.meal.items.filter((i) => i.recipe)).toEqual(recipes);
    expect(o.status).toMatchObject({ stale: ["recipes"], recipesCheckedAt: old.status.recipesCheckedAt });
  });
});

describe("데이터 검증", () => {
  const broken = (edit: (d: AppData) => void) => {
    const d = structuredClone(base);
    edit(d);
    return validateAppData(d, base).errors;
  };
  it("지금 데이터는 통과하고, 빈 값은 오류가 아니다", () => {
    expect(broken(() => {})).toEqual([]);
    expect(broken((d) => (d.products[d.ramen[0]].nutrition!.perPackage!.fiberG = null))).toEqual([]);
  });
  it.each([
    ["오래된 주", (d: AppData) => (d.weekStart = "2026-12-20")],
    ["일요일이 아님", (d: AppData) => (d.weekStart = "2027-01-04")],
    ["컵 나트륨 없음", (d: AppData) => (d.products[d.ramen[0]].nutrition!.perPackage!.sodiumMg = null)],
    ["있을 수 없는 열량", (d: AppData) => (d.products[d.ramen[0]].nutrition!.per100.energyKcal = 5000)],
    ["전체보다 많은 추천 수", (d: AppData) => (d.products[d.ramen[0]].mentions[0].answers = 99)],
    ["질문이 없어짐", (d: AppData) => delete d.questions[d.products[d.ramen[0]].mentions[0].slug]],
    ["컵이 절반 아래로 줄어듦", (d: AppData) => (d.ramen = d.ramen.slice(0, 5))],
    ["숫자가 아닌 메뉴 값", (d: AppData) => ((d.meal.items[0].values as unknown as Record<string, unknown>).sodiumMg = "많음")],
  ])("%s → 공개하지 않는다", (_, edit) => {
    expect(broken(edit as (d: AppData) => void).length).toBeGreaterThan(0);
  });
  it("절반 넘는 컵이 추천에서 빠진 응답은 실패로 끝난다", async () => {
    const o = await runRefresh(setup(results(NEW_WEEK, (_, l) => l.filter((e) => !/신라면|불닭|삼양|오뚜기|진라면|너구리|짜파게티|컵누들|열라면|팔도/.test(e.name)))).deps);
    expect(o).toMatchObject({ outcome: "failed", kind: "invalid-data" });
  });
});

describe("파일 바꾸기", () => {
  let dir = "";
  const prepare = () => {
    dir = mkdtempSync(path.join(tmpdir(), "refresh-"));
    for (const [k, f] of Object.entries(FILES)) {
      mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      cpSync(k === "log" ? FILES.log : `tests/fixtures/${path.basename(f)}`, path.join(dir, f));
    }
    return dir;
  };
  const contents = () => Object.values(FILES).map((f) => readFileSync(path.join(dir, f), "utf8"));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("세 파일을 함께 바꾸고 임시 파일을 남기지 않는다", async () => {
    const o = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    await swap(prepare(), { data: o.data, status: o.status, log: o.log });
    expect(await loadPublished(dir)).toEqual(JSON.parse(JSON.stringify({ data: o.data, status: o.status, log: o.log })));
    expect(readdirSync(path.join(dir, "src/data")).sort()).toEqual(["app-data.json", "refresh-status.json"]);
  });
  it("바꾸는 도중 오류가 나면 모두 되돌린다", async () => {
    prepare();
    const before = contents();
    const o = updated(await runRefresh(setup(results(NEW_WEEK)).deps));
    let n = 0;
    const move = (async (a: string, b: string) => { if (++n === 2) throw new Error("디스크 오류"); return rename(a, b); }) as typeof rename;
    await expect(swap(dir, { data: o.data, status: o.status, log: o.log }, move)).rejects.toThrow("디스크 오류");
    expect(contents()).toEqual(before);
    expect(readdirSync(path.join(dir, "src/data"))).toHaveLength(2);
  });
  it("검증을 통과하지 못한 데이터로는 바꾸지 않는다", async () => {
    prepare();
    const before = contents();
    await expect(swap(dir, { data: { ...base, ramen: [] } })).rejects.toThrow("검증");
    expect(contents()).toEqual(before);
  });
  it("실패를 적어도 추천·영양 데이터는 그대로다", async () => {
    prepare();
    const [before] = contents();
    await swap(dir, { status: { ...status, failure: { at: "2027-01-03T03:00:00Z", kind: "genrank-unavailable" } } });
    expect(contents()[0]).toBe(before);
    expect((await loadPublished(dir)).status.failure!.kind).toBe("genrank-unavailable");
  });
});

describe("호출 수와 키", () => {
  it("실패한 호출도 세고, 상한에 닿으면 보내지 않는다", async () => {
    const calls = newCalls({ genrank: 0, food: 3, recipes: 0 });
    const seen: number[] = [];
    let sent = 0;
    const f = countedFetch(calls.food, () => seen.push(calls.food.attempts), 1000, async () => {
      sent++;
      if (sent === 1) throw new Error("끊김");
      return new Response("", { status: sent === 2 ? 500 : 200 });
    });
    await expect(f("http://x")).rejects.toThrow("끊김");
    expect(seen[0]).toBe(1); // 보내기 전에 이미 적는다
    await f("http://x");
    await f("http://x");
    await expect(f("http://x")).rejects.toThrow(CallLimitError);
    expect(calls.food).toEqual({ attempts: 3, failed: 2, max: 3 });
    expect(sent).toBe(3);
  });
  it("GenRank 클라이언트의 재시도까지 세고 상한을 지킨다", async () => {
    const calls = newCalls({ genrank: 5, food: 0, recipes: 0 });
    const client = new GenRankClient({ apiKey: "k", maxCalls: 5, maxRetries: 2, sleep: async () => {}, fetchImpl: countedFetch(calls.genrank, () => {}, 1000, async () => new Response("{}", { status: 503 })) });
    await expect(client.getQuestionResults("a")).rejects.toMatchObject({ kind: "unavailable" });
    expect(calls.genrank).toEqual({ attempts: 3, failed: 3, max: 5 });
  });
  it("키는 원래 모양과 주소에 들어간 모양 모두 지운다", () => {
    const redact = redactor(["ab+c/d==", "x%2Fy%3D", undefined, ""]);
    expect(redact("ab+c/d== ab%2Bc%2Fd%3D%3D x%2Fy%3D x/y= 정상")).toBe("*** *** *** *** 정상");
  });
});

describe("화면 문장", () => {
  it("한국 시간으로 적고, 새 주 시작 뒤 사흘이 지나야 확인되지 않은 상태로 본다", () => {
    expect(kst("2026-12-30T07:27:50.779Z")).toBe("2026년 12월 30일 16:27");
    expect(isOverdue("2026-12-27", Date.parse("2027-01-05T23:59:00+09:00"))).toBe(false);
    expect(isOverdue("2026-12-27", Date.parse("2027-01-06T00:00:00+09:00"))).toBe(true);
  });
});

describe("새 주의 이번 주 새 한 끼", () => {
  const TARGET = "food-instant-best-convenience-store-food";
  /** 4주 집계를 붙인다. past: 직전 3주에 나온 횟수(모델마다 0~3) */
  const withCells = (past: (name: string) => number, trials = 4) => {
    const all = results(NEW_WEEK);
    for (const [slug, q] of all) {
      const cells = q.entities.flatMap((e) => q.responses.map((r) => ({ entity_id: e.id, model_id: r.model_id, trials, mentions: past(e.name) + (r.entities.some((x) => x.id === e.id) ? 1 : 0), mean_rank: 1 })));
      all.set(slug, { ...q, cells_4w: { from_week: "2026-12-13", to_week: NEW_WEEK, cells } });
    }
    return all;
  };
  it("새 메뉴가 있으면 새 주의 기간과 답변 수로 싣고, 없으면 비운다", async () => {
    const some = updated(await runRefresh(setup(withCells((n) => (n === "맛장우" ? 0 : 1))).deps)).data;
    expect(some.fresh).toMatchObject({ weekStart: NEW_WEEK, from: "2026-12-13", to: "2026-12-27", menus: [{ evidence: [{ question: TARGET, answers: 1, total: 6, beforeTotal: 18 }] }] });
    expect(some.fresh!.menus.map((m) => some.products[m.productId].name)).toEqual(["맛장우"]);
    expect(updated(await runRefresh(setup(withCells(() => 1)).deps)).data.fresh).toBeNull();
  });
  it("집계가 없거나 답이 빠진 주가 있으면 지난주 것을 남기지 않고 비운다", async () => {
    expect(base.fresh).toBeTruthy();
    expect(updated(await runRefresh(setup(results(NEW_WEEK)).deps)).data.fresh).toBeNull();
    expect(updated(await runRefresh(setup(withCells((n) => (n === "맛장우" ? 0 : 1), 3)).deps)).data.fresh).toBeNull();
  });
});
