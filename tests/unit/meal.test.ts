import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { MEAL_STYLES, chooseMeal, fittingMains, mealOptions, mealTotal, mealNutrients, reroll, sodiumCap, swapSlot } from "@/lib/plan/meal";
import { macrosMatch, recipeItem, type RecipeRules } from "@/lib/plan/recipes";
import type { AppData } from "@/lib/plan/types";

const data = appData as unknown as AppData;

describe("한 끼 고르기(실제 데이터)", () => {
  it("라면 29종 × 하루 기준 3가지 × 방식 3가지: 처음·다시 뽑기·다른 것 모두 한도(100%, 없을 때만 130%)를 넘지 않는다", () => {
    for (const limit of [2300, 1900, 1800])
      for (const ramen of data.ramen)
        for (const s of MEAL_STYLES) {
          const remaining = Math.round(limit - data.products[ramen].nutrition!.perPackage!.sodiumMg!);
          let o = mealOptions(data, s.key, 0.3);
          const { capMg: left, relaxed } = sodiumCap(o, remaining, limit);
          expect(relaxed).toBe(fittingMains(o, remaining).length === 0);
          expect(left).toBe(relaxed ? remaining + limit * 0.3 : remaining);
          let meal = chooseMeal(o, {}, left);
          expect(Boolean(meal)).toBe(fittingMains(o, left).length > 0);
          for (let n = 0; meal && n < 6; n++) {
            expect(mealTotal(meal).sodiumMg).toBeLessThanOrEqual(left);
            expect(meal.main && meal.side).toBeTruthy();
            expect(Boolean(meal.base)).toBe(!meal.main!.bowl);
            expect([meal.base, meal.main, meal.side].some((i) => i?.productId)).toBe(true);
            if (n % 2) o = mealOptions(data, s.key, n / 7);
            const next = n % 2 ? reroll(o, meal, left) : swapSlot(o, meal, "main", left);
            if (!next) continue;
            const changed = chooseMeal(o, next, left);
            expect(changed).not.toBeNull();
            expect(changed).not.toEqual(meal);
            meal = changed;
          }
        }
  });
  it("130%까지 넓히면 어떤 라면·기준이든 요리는 한 끼가 나온다", () => {
    for (const limit of [2300, 1900, 1800])
      for (const ramen of data.ramen) {
        const o = mealOptions(data, "cook", 0.3);
        const remaining = Math.round(limit - data.products[ramen].nutrition!.perPackage!.sodiumMg!);
        expect(chooseMeal(o, {}, sodiumCap(o, remaining, limit).capMg), data.products[ramen].name).not.toBeNull();
      }
  });
  it("차트용 합계: 추천 합계와 같고, 값이 하나라도 없으면 0이 아니라 null", () => {
    const buy = chooseMeal(mealOptions(data, "buy", 0.4), {}, 5000)!;
    const n = mealNutrients(buy);
    expect(n).toMatchObject(mealTotal(buy));
    expect(n.sugarG).toBeCloseTo(buy.main!.values.sugarG! + buy.side!.values.sugarG!);
    expect(n.fiberG).toBeNull();
    const cook = mealNutrients(chooseMeal(mealOptions(data, "cook", 0.4), {}, 5000)!);
    expect(cook.sugarG).toBeNull();
    expect(cook.sodiumMg).not.toBeNull();
  });
  it("후보에는 합계에 쓰는 세 값이 모두 있다", () => {
    for (const i of data.meal.items) for (const k of ["energyKcal", "proteinG", "sodiumMg"] as const) expect(i.values[k], i.name).not.toBeNull();
  });
  it("랜덤이어도 기준 안에 드는 조합이 있으면 그 안에서 뽑는다", () => {
    for (let n = 0; n < 200; n++) {
      const seed = n / 200;
      expect(mealTotal(chooseMeal(mealOptions(data, "cook", seed), {}, 750)!).sodiumMg).toBeLessThanOrEqual(750);
      expect(mealTotal(chooseMeal(mealOptions(data, "simple", seed), {}, 750)!).sodiumMg).toBeLessThanOrEqual(750);
    }
  });
  it("같은 seed는 같은 결과, 다른 seed는 고르게 여러 메인이 나온다", () => {
    const main = (seed: number) => chooseMeal(mealOptions(data, "cook", seed), {}, 750)!.main!.id;
    expect(main(0.42)).toBe(main(0.42));
    expect(new Set(Array.from({ length: 300 }, (_, n) => main(n / 300))).size).toBeGreaterThan(50);
  });
  it("기준 안에 드는 조합이 없으면 null", () => {
    expect(chooseMeal(mealOptions(data, "buy", 0.5), {}, 0)).toBeNull();
  });
  it("다시 뽑기: 메인이 바뀌고, 메인이 하나뿐이면 곁들임이 바뀐다", () => {
    const o = mealOptions(data, "cook", 0.2);
    const meal = chooseMeal(o, {}, 750)!;
    expect(chooseMeal(o, reroll(o, meal, 750)!, 750)!.main!.id).not.toBe(meal.main!.id);
    const b = mealOptions(data, "buy", 0.2);
    expect(fittingMains(b, 750)).toHaveLength(1);
    const only = chooseMeal(b, {}, 750)!;
    const again = chooseMeal(b, reroll(b, only, 750)!, 750)!;
    expect(again.main!.id).toBe(only.main!.id);
    expect(again.side!.id).not.toBe(only.side!.id);
  });
  it("시리즈로 추천된 메뉴는 시리즈 이름을 밝힌다", () => {
    const cup = data.meal.items.find((i) => i.name === "오뚜기 컵밥 참치마요덮밥")!;
    expect(cup.series).toBe("오뚜기 컵밥 시리즈");
    expect(data.products[cup.productId!].name).toBe("오뚜기 컵밥 시리즈");
    for (const i of data.meal.items) expect(Boolean(i.productId), i.name).toBe(!i.recipe);
  });
  it("다른 것: 나머지 자리는 그대로 두고 한 바퀴 돈다", () => {
    const o = mealOptions(data, "buy", 0.7);
    const start = chooseMeal(o, {}, 5000)!;
    const seen = new Set<string>();
    let meal = start;
    for (let n = 0; n < o.main.length; n++) {
      meal = chooseMeal(o, swapSlot(o, meal, "main", 5000)!, 5000)!;
      expect(meal.side!.id).toBe(start.side!.id);
      seen.add(meal.main!.id);
    }
    expect(meal.main!.id).toBe(start.main!.id);
    expect(seen.size).toBe(o.main.length);
  });
});

describe("레시피 거르기", () => {
  const rules: RecipeRules = {
    maxMacroGap: 0.2, maxIngredients: 5, excludeWays: ["튀기기"],
    main: { type: "반찬", minProteinG: 10, minKcal: 100, maxKcal: 500, minSodiumMg: 50 },
    side: { type: "국&찌개", minProteinG: 0, minKcal: 0, maxKcal: 250, minSodiumMg: 50 },
  };
  const row = { RCP_SEQ: "1", RCP_NM: "두부구이", RCP_PAT2: "반찬", RCP_WAY2: "굽기", RCP_PARTS_DTLS: "두부 100g, 소금 1g", INFO_ENG: "200", INFO_CAR: "10", INFO_PRO: "15", INFO_FAT: "11", INFO_NA: "200", MANUAL01: "1. 두부를\n굽는다.a" };
  const make = (x: object) => recipeItem({ ...row, ...x }, rules);
  it("맞는 레시피는 재료·단계를 정리해 담고, DB에 없는 항목은 null", () => {
    const i = make({})!;
    expect(i.recipe).toEqual({ way: "굽기", ingredients: "두부 100g, 소금 1g", steps: ["두부를 굽는다."] });
    expect(i.values.sugarG).toBeNull();
  });
  it("표기값이 서로 안 맞거나, 비었거나, 튀김·재료 많음이면 뺀다", () => {
    expect(macrosMatch({ energyKcal: 96, carbG: 5, proteinG: 54, fatG: 3 }, 0.2)).toBe(false);
    for (const x of [{ INFO_PRO: "54" }, { INFO_NA: "" }, { RCP_WAY2: "튀기기" }, { RCP_PARTS_DTLS: "두부,a,b,c,d,e" }]) expect(make(x)).toBeNull();
  });
});
