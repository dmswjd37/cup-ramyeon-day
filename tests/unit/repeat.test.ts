/** 「지난번과 다른 한 끼」: 본 메인을 뒤로 미루되 추천 후보는 바꾸지 않는다 */
import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { EMPTY, MAX_SEEN, addRecent, addSeen, dropSeen, isEmpty, readRecords, seenBefore, writeRecords, type Records } from "@/lib/keep/records";
import { dailyReference } from "@/lib/nutrition/reference";
import { MEAL_STYLES, basicMeals, mealOptions, pickMeal, planMeals } from "@/lib/plan/meal";
import type { AppData } from "@/lib/plan/types";

const data = appData as unknown as AppData;
const SEEDS = Array.from({ length: 40 }, (_, i) => (i + 0.5) / 40);

describe("본 메인 미루기", () => {
  for (const { key, label } of MEAL_STYLES)
    it(`${label}: 후보를 다 볼 때까지 같은 메인이 나오지 않고, 다 보면 가장 오래전 것이 나온다`, () => {
      const plan = basicMeals(mealOptions(data, key, 0));
      let r: Records = EMPTY;
      const n = Math.min(plan.pool.size, MAX_SEEN);
      const shown: string[] = [];
      for (let i = 0; i < n; i++) {
        const meal = pickMeal(mealOptions(data, key, SEEDS[i % 40]), plan, undefined, seenBefore(r))!;
        expect(plan.pool.get(meal.main!.id)!.has(`${meal.side!.id}|${meal.base?.id ?? ""}`)).toBe(true);
        shown.push(meal.main!.id);
        r = addSeen(r, meal.main!.id);
      }
      expect(new Set(shown).size).toBe(n);
      if (n === plan.pool.size) expect(pickMeal(mealOptions(data, key, 0.9), plan, undefined, seenBefore(r))!.main!.id).toBe(shown[0]);
    });

  it("본 것이 없으면 기존 추천과 똑같고, 후보 밖의 본 메뉴는 영향을 주지 않는다", () => {
    const plan = basicMeals(mealOptions(data, "simple", 0));
    const outside = mealOptions(data, "simple", 0).main.filter((i) => !plan.pool.has(i.id)).map((i) => i.id);
    expect(outside.length).toBeGreaterThan(0);
    for (const seed of SEEDS) {
      const options = mealOptions(data, "simple", seed);
      const usual = options.main.find((i) => plan.pool.has(i.id))!.id;
      expect(pickMeal(options, plan)!.main!.id).toBe(usual);
      expect(pickMeal(options, plan, undefined, [...outside, "없는 메뉴"])!.main!.id).toBe(usual);
    }
  });

  it("후보가 하나뿐이면 조건을 풀지 않고 기존처럼 그것을 보여 준다", () => {
    const options = mealOptions(data, "simple", 0.3);
    const contexts = data.ramen.map((id) => ({ eaten: data.products[id].nutrition!.perPackage!, reference: dailyReference("female", "75+") }));
    const single = contexts.map((ctx) => planMeals(options, ctx)).filter((p) => p.pool.size === 1);
    expect(single.length).toBeGreaterThan(0);
    for (const plan of single) expect(pickMeal(options, plan, undefined, [...plan.pool.keys()])).toEqual(pickMeal(options, plan));
  });
});

describe("본 기록 저장", () => {
  it("먹은 컵라면과 따로 적고, 따로 지운다", () => {
    const r = addSeen(addSeen(addRecent(EMPTY, "신라면컵"), "a"), "b");
    expect(r).toMatchObject({ recent: ["신라면컵"], seen: ["b", "a"] });
    expect(seenBefore(addSeen(r, "a"))).toEqual(["b", "a"]);
    expect(addSeen(r, "b")).toBe(r);
    expect(readRecords(writeRecords(r))).toEqual({ records: r, state: "ok" });
    expect(readRecords(writeRecords(dropSeen(r))).records).toEqual({ recent: ["신라면컵"], reference: null, trays: [] });
    expect(isEmpty(addSeen(EMPTY, "a"))).toBe(false);
    expect(isEmpty(dropSeen(addSeen(EMPTY, "a")))).toBe(true);
  });
  it("정한 수까지만 두고, 깨진 것은 빼고 읽는다", () => {
    let r: Records = EMPTY;
    for (let i = 0; i < MAX_SEEN + 5; i++) r = addSeen(r, `m${i}`);
    expect(r.seen).toHaveLength(MAX_SEEN);
    expect(r.seen![0]).toBe(`m${MAX_SEEN + 4}`);
    expect(readRecords('{"v":1,"recent":["신라면컵"],"reference":null,"trays":[],"seen":["a",7]}')).toMatchObject({ state: "repaired", records: { recent: ["신라면컵"], seen: ["a"] } });
    expect(readRecords('{"v":1,"recent":["신라면컵"],"reference":null,"trays":[]}')).toMatchObject({ state: "ok" });
  });
});
