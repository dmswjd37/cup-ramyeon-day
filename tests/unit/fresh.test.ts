/** 「이번 주 새 한 끼」: 새 메뉴가 있는 주, 없는 주, 견줄 수 없는 주 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { FreshMeal } from "@/components/fresh-meal";
import { WeekNews } from "@/components/week-news";
import type { WeeklySnapshot } from "@/lib/genrank/snapshot";
import { dailyReference } from "@/lib/nutrition/reference";
import { freshOffers } from "@/lib/plan/fresh";
import { AGE_GROUPS } from "@/lib/plan/kdri";
import { basicMeals, evaluateMeal, mealOptions, pickMeal } from "@/lib/plan/meal";
import type { AppData, FreshMenus } from "@/lib/plan/types";
import { findFresh, freshErrors, sameProduct } from "@/lib/refresh/fresh";
import { validateAppData } from "@/lib/refresh/validate";

const data = appData as unknown as AppData;
const fresh = data.fresh!;
const nameOf = (id: string) => data.products[id].name;
type Extra = { slug: string; name: string; now: number; total4w: number };
/** 화면 데이터의 이번 주 답변 수로 스냅샷을 만든다. before: 이름 → 직전 3주 언급 수(적지 않으면 3) */
function snapshot(before: Record<string, number>, { even = true, extra = [] as Extra[] } = {}): WeeklySnapshot {
  const product = (name: string, now: number, total4w: number) => ({ id: name, slug: name, name, answersLatest: now, bestRankLatest: 1, mentions4w: total4w, trials4w: 24 });
  return {
    weekStart: data.weekStart, collectedAt: data.collectedAt, source: "시험", failed: [],
    questions: Object.entries(data.questions).map(([slug, q]) => ({
      slug, text: q.text, topic: null, intent: null, status: "active", weekStart: data.weekStart, models: [], answersLatest: q.answers, window4w: null, even4w: even,
      products: [
        ...Object.values(data.products).filter((p) => !p.cupSize).flatMap((p) => p.mentions.filter((m) => m.slug === slug).map((m) => product(p.name, m.answers, m.answers + (before[p.name] ?? 3)))),
        ...extra.filter((e) => e.slug === slug).map((e) => product(e.name, e.now, e.total4w)),
      ],
    })),
  };
}
const found = (snap: WeeklySnapshot) => (findFresh(data, snap)?.menus ?? []).map((m) => nameOf(m.productId));

describe("새 메뉴 찾기", () => {
  it("직전 3주 언급이 0인 메인만 찾고, 모두 전부터 나왔으면 null이다", () => {
    expect(found(snapshot({ 맛장우: 0 }))).toEqual(["맛장우"]);
    expect(findFresh(data, snapshot({ 맛장우: 1 }))).toBeNull();
    expect(findFresh(data, snapshot({}))).toBeNull();
    // 밥과 곁들임은 한 끼가 아니다
    expect(findFresh(data, snapshot({ 쌀밥한공기: 0, "셀렉스 프로핏 모카초콜릿": 0 }))).toBeNull();
  });
  it("근거는 이번 주 답변 수와 직전 3주의 답변 수다", () => {
    const f = findFresh(data, snapshot({ 맛장우: 0 }))!;
    expect(f).toMatchObject({ weekStart: "2026-12-27", from: "2026-12-06", to: "2026-12-20" });
    expect(f.menus[0].evidence).toEqual([{ question: "food-instant-best-convenience-store-food", answers: 1, total: 6, beforeTotal: 18 }]);
    expect(freshErrors(f, data)).toEqual([]);
  });
  it("모델이나 주가 달라 조건이 같지 않은 질문이면 견주지 않는다", () => {
    expect(findFresh(data, snapshot({ 맛장우: 0 }, { even: false }))).toBeNull();
    const old = snapshot({ 맛장우: 0 });
    for (const q of old.questions) delete q.even4w; // 이 항목이 없던 때의 스냅샷
    expect(findFresh(data, old)).toBeNull();
  });
  it("다른 질문에서라도 직전 3주에 나왔으면 새 메뉴가 아니다", () => {
    expect(found(snapshot({ 맛장우: 0 }, { extra: [{ slug: "instant-meals-offer-value-money-ko", name: "맛장우", now: 0, total4w: 1 }] }))).toEqual([]);
  });
  it("표기만 다른 이름이 전에 나왔으면 새 메뉴가 아니다", () => {
    expect(found(snapshot({ 맛장우: 0 }, { extra: [{ slug: "instant-meals-offer-value-money-ko", name: "맛장우 도시락 시리즈", now: 0, total4w: 2 }] }))).toEqual([]);
    // 실제로 있었던 두 경우(2026-12-27 주)
    const costco = "코스트코 오뚜기 3분 카레 12개+짜장 6개";
    expect(found(snapshot({ [costco]: 0 }))).toEqual([]);
    expect(found(snapshot({ "혜자로운 도시락": 0 }))).toEqual([]);
    expect(sameProduct(costco, "오뚜기 3분 카레")).toBe(true);
    expect(sameProduct("혜자로운 도시락", "혜자로운 시리즈")).toBe(true);
    // 브랜드 이름이 들어 있는 것만으로는 같은 제품이 아니다
    expect(sameProduct("셀렉스 프로핏 모카초콜릿", "셀렉스")).toBe(false);
    expect(sameProduct("한끼만족 11첩 수반상", "CU 7첩한상")).toBe(false);
  });
});

describe("공개 전 검증", () => {
  it("주, 기간, 메뉴, 답변 수가 데이터와 다르면 막는다", () => {
    expect(validateAppData(data, null).errors).toEqual([]);
    const wrong = (over: Partial<FreshMenus>) => validateAppData({ ...data, fresh: { ...fresh, ...over } }, null).errors.length;
    expect(wrong({ weekStart: "2026-12-20" })).toBeGreaterThan(0);
    expect(wrong({ from: "2026-11-29" })).toBeGreaterThan(0);
    expect(wrong({ menus: [] })).toBeGreaterThan(0);
    const [m] = fresh.menus;
    expect(wrong({ menus: [{ ...m, items: ["없는 메뉴"] }] })).toBeGreaterThan(0);
    expect(wrong({ menus: [{ ...m, evidence: [{ ...m.evidence[0], answers: 5 }] }] })).toBeGreaterThan(0);
  });
});

describe("지금 조건에서 차릴 수 있는 것만", () => {
  it("기본 추천: 기본 추천 후보에 드는 메인만 나오고, 차리면 그 메인이 나온다", () => {
    const offers = freshOffers(data, null, "simple");
    expect(offers.map((o) => [nameOf(o.menu.productId), o.style])).toEqual([["맛장우", "buy"]]);
    const pool = basicMeals(mealOptions(data, "buy", 0)).pool;
    for (const main of offers[0].mains) {
      expect(pool.has(main.id)).toBe(true);
      expect(pickMeal(mealOptions(data, "buy", 0.4), offers[0].plan, main.id)!.main!.id).toBe(main.id);
    }
    expect(offers[0].mains.length).toBeLessThan(offers[0].menu.items.length);
  });
  it("내 기준: 차린 한 끼는 컵라면과 합친 나트륨이 늘 기준 이내다", () => {
    let served = 0;
    let hidden = 0;
    for (const id of data.ramen)
      for (const age of AGE_GROUPS)
        for (const sex of ["female", "male"] as const) {
          const ctx = { eaten: data.products[id].nutrition!.perPackage!, reference: dailyReference(sex, age) };
          const offers = freshOffers(data, ctx, "simple");
          if (!offers.length) hidden++;
          for (const o of offers)
            for (const main of o.mains) {
              served++;
              expect(evaluateMeal(pickMeal(mealOptions(data, o.style, 0.4), o.plan, main.id)!, ctx).sodiumExcessMg).toBeLessThanOrEqual(0.1);
            }
        }
    expect(served).toBeGreaterThan(0);
    expect(hidden).toBeGreaterThan(0);
  });
  it("자료가 없거나 다른 주의 것이면 아무것도 없다", () => {
    for (const f of [null, undefined, { ...fresh, weekStart: "2026-12-20" }]) expect(freshOffers({ ...data, fresh: f }, null, "buy")).toEqual([]);
  });
});

describe("화면", () => {
  const card = (d: AppData, style: "simple" | "buy") => renderToStaticMarkup(createElement(FreshMeal, { data: d, offers: freshOffers(d, null, style), style, mainId: undefined, seen: [], onServe: () => {} }));
  const quiet = (f: AppData["fresh"]) => renderToStaticMarkup(createElement(WeekNews, { data: { ...data, news: null, fresh: f } }));
  it("기간, 질문, 답변 수, 출처를 적고, 방식이 바뀔 때만 미리 알린다", () => {
    const html = card(data, "simple").replace(/<[^>]+>/g, "");
    for (const text of ["2026-12-06~2026-12-20", "편의점 도시락 맛있는 거 추천해 줘", "6개 중 1개", "18개 중 0개", "GenRank.com", "「간단히 차려 먹을래」에서 「사서 먹을래」로 바뀌어요"]) expect(html).toContain(text);
    expect(card(data, "buy")).not.toContain("바뀌어요");
  });
  it("새 메뉴가 없으면 식판 아래 영역도, 첫 화면 한 줄도 없다", () => {
    expect(card({ ...data, fresh: null }, "simple")).toBe("");
    expect(quiet(fresh)).toContain("이번 주 새 한 끼");
    expect(quiet(null)).not.toContain("새 한 끼");
    expect(quiet(null)).toContain("2026-12-27 주");
  });
});
