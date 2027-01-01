import { describe, expect, it } from "vitest";
import log from "../../data/refresh-log.json";
import appData from "@/data/app-data.json";
import { hasNews, menuGroups, newsHeadline, type WeekNews } from "@/lib/plan/news";
import type { AppData } from "@/lib/plan/types";
import { compareWeeks, newsErrors, type WeekSummary } from "@/lib/refresh/week";

const data = appData as unknown as AppData;
const value = (foodCode: string, sodiumMg = 1000) => ({ foodCode, amount: "100g", sodiumMg, energyKcal: 400 });
/** 작은 가상의 주. 컵 ㄱ·ㄴ, 메뉴 ㄷ */
const week = (weekStart: string, edit: (w: WeekSummary) => void = () => {}): WeekSummary => {
  const w: WeekSummary = {
    weekStart,
    questions: { q1: { text: "질문1", answers: 6 }, q2: { text: "질문2", answers: 6 } },
    names: { 가: { q1: 3 }, 나: { q1: 2, q2: 1 }, 다: { q2: 4 } },
    links: { cups: { ㄱ: ["가"], ㄴ: ["나"] }, menus: { ㄷ: ["다"] }, recipeRules: "r" },
    cups: { ㄱ: value("1"), ㄴ: value("2") },
    menus: { ㄷ: value("3") },
    recipes: ["recipe:1"],
    size: { name: "가", large: "ㄱ", small: "ㄴ", style: "방식", largeMenus: 5, smallMenus: 9 },
    low: ["ㄱ"],
  };
  edit(w);
  return w;
};
const A = "2026-12-27";
const B = "2027-01-03";
const diff = (before: (w: WeekSummary) => void, after: (w: WeekSummary) => void = () => {}) => compareWeeks(week(A, before), week(B, after));

describe("두 주 견주기", () => {
  it("같으면 달라진 점이 없다", () => {
    const n = diff(() => {});
    expect(hasNews(n)).toBe(false);
    expect(n).toMatchObject({ weekStart: B, previousWeek: A });
  });
  it("같은 주나 거꾸로는 견주지 않는다", () => {
    expect(() => compareWeeks(week(B), week(B))).toThrow("견줄 수 없는 주");
    expect(() => compareWeeks(week(B), week(A))).toThrow("견줄 수 없는 주");
  });
  const without = (w: WeekSummary) => {
    delete w.names["나"];
    delete w.cups["ㄴ"];
  };
  it("AI 추천에 새로 나오거나 나오지 않은 컵", () => {
    expect(diff(without).cups).toEqual([{ name: "ㄴ", change: "in", cause: "genrank" }]);
    expect(diff(() => {}, without).cups).toEqual([{ name: "ㄴ", change: "out", cause: "genrank" }]);
  });
  it("우리가 연결을 더하거나 바꾸거나 뺀 것은 AI 추천 변화가 아니다", () => {
    const unlink = (w: WeekSummary) => {
      without(w);
      delete w.links.cups["ㄴ"];
    };
    expect(diff(unlink).cups).toEqual([{ name: "ㄴ", change: "in", cause: "scope" }]);
    expect(diff(() => {}, unlink).cups).toEqual([{ name: "ㄴ", change: "out", cause: "scope" }]);
    expect(diff((w) => { without(w); w.links.cups["ㄴ"] = ["다른 이름"]; }).cups[0].cause).toBe("scope");
    // 새로 이은 이름은 답변 수 변화로도 세지 않는다
    expect(diff(unlink).answers).toEqual([]);
  });
  it("새로 보기 시작한 질문에서만 나온 이름도 AI 추천 변화가 아니다", () => {
    const n = diff((w) => { without(w); delete w.questions.q1; delete w.questions.q2; w.names = {}; });
    expect(n.cups[0].cause).toBe("scope");
    expect(diff((w) => { w.questions.q1.text = "다른 말"; w.names["가"].q1 = 1; }).answers).toEqual([]);
  });
  it("추천은 그대로인데 영양값을 새로 확인한 메뉴", () => {
    expect(diff((w) => void delete w.menus["ㄷ"]).menus).toEqual([{ name: "ㄷ", change: "in", cause: "nutrition", source: "다" }]);
  });
  it("답변 수: 같은 질문, 같은 전체 답변 수에서만. 컵이 여럿이어도 이름마다 한 번", () => {
    const more = (w: WeekSummary) => void (w.names["가"].q1 = 5);
    const both = (w: WeekSummary) => void (w.links.cups["ㄴ"] = ["나", "가"]);
    expect(diff(both, (w) => { both(w); more(w); }).answers).toEqual([{ name: "가", question: "q1", total: 6, before: 3, after: 5 }]);
    expect(diff(() => {}, (w) => { more(w); w.questions.q1.answers = 5; }).answers).toEqual([]);
  });
  it("식약처 값: 같은 식품코드의 값이 바뀐 것만. 소수 차이와 다른 제품으로 이은 것은 아니다", () => {
    const n = diff(() => {}, (w) => void (w.cups["ㄱ"] = value("1", 900)));
    expect(n.values).toMatchObject([{ name: "ㄱ", cup: true, before: { sodiumMg: 1000 }, after: { sodiumMg: 900 } }]);
    expect(n.cups).toEqual([]);
    expect(diff(() => {}, (w) => void (w.cups["ㄱ"] = value("1", 1000.3))).values).toEqual([]);
    expect(diff(() => {}, (w) => void (w.cups["ㄱ"] = value("9", 900))).values).toEqual([]);
  });
  it("레시피 수와 발견 결과. 고르는 규칙을 우리가 바꿨으면 레시피 변화로 적지 않는다", () => {
    const more = (w: WeekSummary) => void w.recipes.push("recipe:2");
    expect(diff(() => {}, more).recipes).toEqual({ in: 1, out: 0 });
    expect(diff(() => {}, (w) => { more(w); w.links.recipeRules = "x"; }).recipes).toEqual({ in: 0, out: 0 });
    const n = diff(() => {}, (w) => { w.size!.smallMenus = 11; w.low = ["ㄴ"]; });
    expect(n.size).toMatchObject({ before: { smallMenus: 9 }, after: { smallMenus: 11 } });
    expect(n.low).toEqual({ in: ["ㄴ"], out: ["ㄱ"] });
  });
});

describe("화면에 적을 말", () => {
  it("가장 먼저 볼 것 하나를 고르고, 한 이름의 메뉴는 묶는다", () => {
    const none = diff(() => {});
    const cups = ["ㄱ", "ㄴ", "ㄷ"].map((name) => ({ name, change: "in" as const, cause: "genrank" as const }));
    expect(newsHeadline({ ...none, cups })).toBe("새로 추천된 컵라면: ㄱ, ㄴ 외 1종");
    expect(newsHeadline({ ...none, cups: cups.map((c) => ({ ...c, cause: "scope" as const })) })).toBe("목록에 더한 컵라면: ㄱ, ㄴ 외 1종");
    expect(menuGroups([{ name: "a", source: "시리즈" }, { name: "b", source: "시리즈" }, { name: "c", source: "c" }].map((m) => ({ ...m, change: "in", cause: "genrank" })))).toEqual([{ title: "시리즈 메뉴 2개", names: ["a", "b"] }, { title: "c", names: ["c"] }]);
  });
});

describe("공개 전 확인", () => {
  const news = data.news!;
  it("시험용 비교 결과는 시험용 데이터와 맞는다", () => expect(newsErrors(news, data)).toEqual([]));
  it.each<[string, Partial<WeekNews>]>([
    ["측정 주가 데이터와 다름", { weekStart: "2027-01-10" }],
    ["견준 주가 올바르지 않음", { previousWeek: news.weekStart }],
    ["견준 주가 올바르지 않음", { previousWeek: "2026-12-21" }],
    ["컵라면이 중복됨", { cups: [news.cups[0], news.cups[0]] }],
    ["컵라면 목록과 맞지 않음", { cups: [{ name: "없는 컵", change: "in", cause: "genrank" }] }],
    ["답변 수가 올바르지 않음", { answers: [{ name: "가", question: "q", total: 6, before: 1, after: 7 }] }],
  ])("%s", (message, over) => expect(newsErrors({ ...news, ...over }, data).join()).toContain(message));
  it("기록에는 주별 요약만 있고 쓰지 않는 이름은 없다", () => {
    for (const w of [log.current, log.previous] as unknown as (WeekSummary | null)[]) {
      if (!w) continue;
      const linked = new Set([...Object.values(w.links.cups), ...Object.values(w.links.menus)].flat());
      expect(Object.keys(w.names).filter((n) => !linked.has(n))).toEqual([]);
    }
  });
});
