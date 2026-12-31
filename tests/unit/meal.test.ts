import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { dailyReference } from "@/lib/nutrition/reference";
import { AGE_GROUPS, type AgeGroup, type Sex } from "@/lib/plan/kdri";
import { MEAL_STYLES, chooseMeal, countWithin, evaluateMeal, leftSodium, mealNutrients, mealOptions, mealState, mealTotal, pickMeal, picksOf, planMeals, reroll, swapSlot, type MealContext, type MealOptions } from "@/lib/plan/meal";
import { macrosMatch, recipeItem, type RecipeRules } from "@/lib/plan/recipes";
import type { AppData, MealItem, MealSlot, MealStyle, NutritionValues } from "@/lib/plan/types";

const data = appData as unknown as AppData;
const cup = (name: string) => data.products[data.ramen.find((id) => data.products[id].name === name)!].nutrition!.perPackage!;
const ctxOf = (name: string, sex: Sex = "female", age: AgeGroup = "19-29"): MealContext => ({ eaten: cup(name), reference: dailyReference(sex, age) });
const planOf = (style: MealStyle, ctx: MealContext) => planMeals(mealOptions(data, style, 0), ctx);
const stateOf = (style: MealStyle, ctx: MealContext) =>
  mealState(planOf(style, ctx), ctx, MEAL_STYLES.some((s) => countWithin(mealOptions(data, s.key, 0), leftSodium(ctx)) > 0));
const sum = (ctx: MealContext, m: { sodiumMg: number }) => ctx.eaten.sodiumMg! + m.sodiumMg;

describe("한 끼 고르기(실제 데이터)", () => {
  it("나이대 7(여성)·3(남성) × 라면 29 × 방식 3: 늘 한 끼가 나오고, 기준 이내 후보가 있으면 다시 뽑기·다른 것도 기준을 넘지 않는다", () => {
    for (const sex of ["female", "male"] as const)
      for (const age of sex === "female" ? AGE_GROUPS : (["15-18", "65-74", "75+"] as const))
        for (const id of data.ramen) {
          const ctx: MealContext = { eaten: data.products[id].nutrition!.perPackage!, reference: dailyReference(sex, age) };
          const limit = ctx.reference.sodiumMg!.value!;
          for (const s of MEAL_STYLES) {
            const plan = planOf(s.key, ctx);
            const hasWithin = countWithin(mealOptions(data, s.key, 0), leftSodium(ctx)) > 0;
            expect(plan.within).toBe(hasWithin);
            let meal = pickMeal(mealOptions(data, s.key, 0.3), plan)!;
            for (let n = 0; n < 4; n++) {
              expect(meal.main && meal.side).toBeTruthy();
              expect(Boolean(meal.base)).toBe(!meal.main!.bowl);
              // 처음 추천과 다시 뽑기: 기준 이내 후보가 있으면 넘지 않고, 없으면 적은 쪽 경계를 넘지 않는다
              expect(mealTotal(meal).sodiumMg).toBeLessThanOrEqual(plan.capMg);
              if (hasWithin) expect(sum(ctx, mealTotal(meal))).toBeLessThanOrEqual(limit + 0.1);
              else expect(sum(ctx, mealTotal(meal))).toBeGreaterThan(limit);
              const o = mealOptions(data, s.key, n / 7);
              // 다른 것: 지금 것 말고 ok인 대체가 있으면 반드시 ok가 나온다
              const slot = n % 2 ? "main" : "side";
              const swapped = swapSlot(o, meal, slot, ctx);
              const hasOk = o[slot].some((i) => i.id !== meal[slot]!.id && evaluateMeal(chooseMeal(o, { ...picksOf(meal), [slot]: i.id }, Infinity)!, ctx).ok);
              expect(swapped).not.toBeNull();
              if (hasOk) expect(evaluateMeal(chooseMeal(o, swapped!, Infinity)!, ctx).ok).toBe(true);
              const next = reroll(o, plan, meal);
              if (!next) continue;
              const changed = chooseMeal(o, next, plan.capMg)!;
              expect(changed).not.toEqual(meal);
              meal = changed;
            }
          }
        }
  }, 60_000);
  it("상태 A: 기준 이내 후보가 있으면 다른 하루 기준도 넘지 않는 조합을 고른다", () => {
    const ctx = ctxOf("신라면 큰사발");
    for (const s of MEAL_STYLES) {
      expect(stateOf(s.key, ctx)).toBe("within");
      for (let n = 0; n < 20; n++) expect(evaluateMeal(pickMeal(mealOptions(data, s.key, n / 20), planOf(s.key, ctx))!, ctx).over).toEqual([]);
    }
  });
  it("상태 B: 이 방식에만 없으면 다른 방식을 알리고, 이 방식에서는 나트륨이 적은 쪽을 준다", () => {
    const ctx = ctxOf("팔도 킹뚜껑");
    expect(stateOf("buy", ctx)).toBe("other-style");
    expect(stateOf("cook", ctx)).toBe("within");
    const plan = planOf("buy", ctx);
    const o = mealOptions(data, "buy", 0);
    const all = o.main.flatMap((main) => o.side.map((side) => ({ key: `${side.id}|`, id: main.id, ...mealTotal({ base: null, main, side }) })));
    const pool = all.filter((m) => plan.pool.get(m.id)?.has(m.key));
    const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
    const middle = median(all.map((m) => m.energyKcal));
    expect(plan.pool.size).toBeGreaterThan(1);
    expect(median(pool.map((m) => m.sodiumMg))).toBeLessThan(median(all.map((m) => m.sodiumMg)));
    // 나트륨이 적다고 양이 적은 메뉴만 나오지 않는다
    expect(pool.some((m) => m.energyKcal >= middle)).toBe(true);
    expect(pool.some((m) => m.energyKcal < middle)).toBe(true);
  });
  it("상태 C: 모든 방식이 기준을 넘어도 한 끼는 나온다", () => {
    const ctx = ctxOf("큰컵 삼양라면", "female", "75+");
    expect(leftSodium(ctx)).toBeGreaterThan(0);
    for (const s of MEAL_STYLES) {
      expect(stateOf(s.key, ctx)).toBe("none-within");
      expect(pickMeal(mealOptions(data, s.key, 0.5), planOf(s.key, ctx))).not.toBeNull();
    }
  });
  it("상태 D: 컵라면만으로 넘은 경우. 예전 130% 한도로는 결과가 없던 방식도 나온다", () => {
    const ctx = ctxOf("삼양1963 큰컵", "female", "75+");
    expect(leftSodium(ctx)).toBeLessThan(0);
    for (const s of MEAL_STYLES) expect(stateOf(s.key, ctx)).toBe("ramen-over");
    const meal = pickMeal(mealOptions(data, "buy", 0.5), planOf("buy", ctx))!;
    expect(sum(ctx, mealTotal(meal))).toBeGreaterThan(1800 * 1.3);
  });
  it("라면이나 나이대가 바뀌면 후보도 다시 계산된다", () => {
    const cap = (n: string, age: AgeGroup) => planOf("cook", ctxOf(n, "female", age)).capMg;
    expect(cap("신라면 큰사발", "19-29")).toBeCloseTo(2300 - 1550.4, 0);
    expect(cap("컵 불닭볶음면", "19-29")).toBeCloseTo(2300 - 630, 0);
    expect(cap("컵 불닭볶음면", "75+")).toBeCloseTo(1800 - 630, 0);
  });
  it("차트용 합계: 추천 합계와 같고, 값이 하나라도 없으면 0이 아니라 null", () => {
    const ctx = ctxOf("컵 불닭볶음면");
    const buy = pickMeal(mealOptions(data, "buy", 0.4), planOf("buy", ctx))!;
    expect(mealNutrients(buy)).toMatchObject(mealTotal(buy));
    expect(mealNutrients(buy).sugarG).toBeCloseTo(buy.main!.values.sugarG! + buy.side!.values.sugarG!);
    const cook = mealNutrients(pickMeal(mealOptions(data, "cook", 0.4), planOf("cook", ctx))!);
    expect(cook.sugarG).toBeNull();
    expect(cook.sodiumMg).not.toBeNull();
  });
  it("후보에는 합계에 쓰는 세 값이 모두 있고, 나머지 항목도 빠지지 않고 값 또는 null이다", () => {
    const keys = Object.keys(cup("신라면 큰사발"));
    expect(keys).toHaveLength(10);
    for (const i of data.meal.items) {
      for (const k of ["energyKcal", "proteinG", "sodiumMg"] as const) expect(i.values[k], i.name).not.toBeNull();
      expect(Object.keys(i.values).sort(), i.name).toEqual([...keys].sort());
    }
    for (const id of data.ramen) expect(Object.keys(data.products[id].nutrition!.perPackage!).sort()).toEqual([...keys].sort());
  });
  it("같은 seed는 같은 결과, 다른 seed는 고르게 여러 메인이 나온다", () => {
    const plan = planOf("cook", ctxOf("신라면 큰사발"));
    const main = (seed: number) => pickMeal(mealOptions(data, "cook", seed), plan)!.main!.id;
    expect(main(0.42)).toBe(main(0.42));
    expect(new Set(Array.from({ length: 300 }, (_, n) => main(n / 300))).size).toBeGreaterThan(50);
  });
  it("다시 뽑기: 후보 메인을 다 보여 준 뒤에야 같은 메인이 다시 나온다", () => {
    const plan = planOf("buy", ctxOf("컵 불닭볶음면"));
    let meal = pickMeal(mealOptions(data, "buy", 0.1), plan)!;
    const seen = [meal.main!.id];
    for (let n = 1; n < plan.pool.size; n++) {
      const o = mealOptions(data, "buy", n / 50);
      meal = chooseMeal(o, reroll(o, plan, meal, seen)!, plan.capMg)!;
      seen.push(meal.main!.id);
    }
    expect(plan.pool.size).toBeGreaterThan(3);
    expect(new Set(seen).size).toBe(plan.pool.size);
  });
  it("다시 뽑기: 메인이 하나뿐이면 곁들임이 바뀐다", () => {
    const plan = planOf("buy", ctxOf("신라면 큰사발"));
    expect(plan.pool.size).toBe(1);
    const o = mealOptions(data, "buy", 0.2);
    const only = pickMeal(o, plan)!;
    const again = chooseMeal(o, reroll(o, plan, only)!, plan.capMg)!;
    expect(again.main!.id).toBe(only.main!.id);
    expect(again.side!.id).not.toBe(only.side!.id);
  });
  it("시리즈로 추천된 메뉴는 시리즈 이름을, 제품은 영양값이 나온 DB 항목을 밝힌다", () => {
    const item = data.meal.items.find((i) => i.name === "오뚜기 컵밥 참치마요덮밥")!;
    expect(item.series).toBe("오뚜기 컵밥 시리즈");
    expect(data.products[item.productId!].name).toBe("오뚜기 컵밥 시리즈");
    for (const i of data.meal.items) {
      expect(Boolean(i.productId), i.name).toBe(!i.recipe);
      expect(Boolean(i.db?.name), i.name).toBe(!i.recipe);
    }
  });
  it("다른 것: 나머지 자리는 그대로 두고, 기준을 만족하는 것을 모두 본 뒤에야 다시 나온다", () => {
    const ctx = ctxOf("컵 불닭볶음면");
    const o = mealOptions(data, "buy", 0.7);
    let meal = pickMeal(o, planOf("buy", ctx))!;
    const start = meal;
    const ok = o.main.filter((main) => evaluateMeal({ ...start, main }, ctx).ok).length;
    const seen: string[] = [meal.main!.id];
    for (let n = 1; n < ok; n++) {
      meal = chooseMeal(o, swapSlot(o, meal, "main", ctx, seen)!, Infinity)!;
      expect(meal.side!.id).toBe(start.side!.id);
      expect(evaluateMeal(meal, ctx).ok).toBe(true);
      seen.push(meal.main!.id);
    }
    expect(ok).toBeGreaterThan(5);
    expect(new Set(seen).size).toBe(ok);
  });
  it("분량: 1회 섭취참고량의 2배가 넘는 포장과 재료가 2인분인 레시피는 처음 추천·다시 뽑기에 나오지 않는다", () => {
    const uncertain = data.meal.items.filter((i) => i.portion);
    const rice = uncertain.filter((i) => i.name.endsWith("볶음밥"));
    expect(rice.map((i) => [i.amount, i.portion])).toEqual([["460g", { kind: "package", servingRef: "210g" }], ["460g", { kind: "package", servingRef: "210g" }]]);
    // 포장 전체 값 그대로(절반으로 나누지 않는다): 100g당 470mg × 460g
    expect(rice.find((i) => i.name.includes("통새우"))!.values.sodiumMg).toBe(2162);
    for (const name of data.ramen.map((id) => data.products[id].name))
      for (const style of ["cook", "simple"] as const) for (const id of planOf(style, ctxOf(name)).pool.keys()) expect(uncertain.map((i) => i.id)).not.toContain(id);
  });
  it("나트륨이 적은 쪽에서 고를 때도 탄수화물·단백질·지방 비율이 맞는 식사를 준다", () => {
    for (const name of ["큰컵 삼양라면", "삼양1963 큰컵"]) {
      const ctx = ctxOf(name, "female", "75+");
      for (const s of MEAL_STYLES)
        for (let n = 0; n < 10; n++) {
          const meal = pickMeal(mealOptions(data, s.key, n / 10), planOf(s.key, ctx))!;
          const fit = evaluateMeal(meal, ctx);
          expect(fit.ok).toBe(false); // 기준을 만족하는 식단으로 표시하지 않는다
          expect(fit.over).toEqual([]);
          expect(fit.balanced).toBeGreaterThanOrEqual(2);
        }
    }
  });
});

describe("추천 비교 기준(만든 데이터)", () => {
  const values = (o: Partial<NutritionValues>): NutritionValues => ({ energyKcal: 400, carbG: 60, proteinG: 15, fatG: 11, sugarG: 5, sodiumMg: 300, cholesterolMg: 0, satFatG: 2, transFatG: 0, fiberG: null, ...o });
  const item = (id: string, slot: MealSlot, o: Partial<NutritionValues> = {}): MealItem => ({ id, name: id, slot, bowl: slot === "main", styles: ["buy"], values: values(o), db: null, amount: null, productId: null, series: null, portion: null, recipe: null });
  const ctx: MealContext = { eaten: values({ sodiumMg: 1000, satFatG: 8 }), reference: dailyReference("female", "19-29") }; // 포화지방 15.6g 미만
  const side = item("side", "side", { sodiumMg: 0, satFatG: 0 });
  const options = (main: MealItem[], sides = [side]): MealOptions => ({ base: [], main, side: sides });

  it("나트륨이 더 적어도 포화지방이 넘는 조합은, 넘지 않는 것이 하나라도 있으면 뽑지 않는다", () => {
    const good = Array.from({ length: 5 }, (_, n) => item(`good${n}`, "main", { sodiumMg: 900 }));
    const fatty = item("fatty", "main", { sodiumMg: 100, satFatG: 9 });
    expect([...planMeals(options([fatty, ...good]), ctx).pool.keys()].sort()).toEqual(good.map((g) => g.id));
    expect([...planMeals(options([fatty, good[0]]), ctx).pool.keys()]).toEqual(["good0"]);
    expect([...planMeals(options([fatty]), ctx).pool.keys()]).toEqual(["fatty"]); // 그것뿐이면 보여 준다
  });
  it("모르는 값은 0으로 치지 않고, 아는 값만으로 이미 넘으면 넘었다고 센다", () => {
    const fit = (o: Partial<NutritionValues>, eaten = ctx.eaten) => evaluateMeal({ base: null, main: item("m", "main", o), side }, { ...ctx, eaten });
    expect(fit({ satFatG: null })).toMatchObject({ over: [], unknown: ["satFatG"] });
    expect(fit({ satFatG: null }, values({ satFatG: 16 }))).toMatchObject({ over: ["satFatG"], unknown: [] });
    expect(fit({ satFatG: 0 }).unknown).toEqual([]);
  });
  it("상태 E: 후보 데이터가 없으면 기준 초과가 아니라 데이터 부족이다", () => {
    for (const o of [options([]), options([item("m", "main")], []), options([{ ...item("m", "main"), bowl: false }])]) {
      const plan = planMeals(o, ctx);
      expect(pickMeal(o, plan)).toBeNull();
      expect(mealState(plan, ctx, false)).toBe("no-data");
      expect(countWithin(o, Infinity)).toBe(0);
    }
  });
  it("분량이 확인되지 않은 음식은 기준 이내여도 비교 후보이고, 확인된 것이 있으면 뽑지 않는다", () => {
    const big: MealItem = { ...item("big", "main"), portion: { kind: "package", servingRef: "210g" } };
    expect(evaluateMeal({ base: null, main: big, side }, ctx)).toMatchObject({ sodiumExcessMg: -1000, ok: false });
    expect([...planMeals(options([big, item("a", "main")]), ctx).pool.keys()]).toEqual(["a"]);
  });
  it("개별 교체: 식판 전체를 다시 평가해 만족하는 것부터, 다 본 뒤에는 비교 후보를 표시와 함께 준다", () => {
    const o = options([item("a", "main", { sodiumMg: 200 }), item("salty", "main", { sodiumMg: 2000 }), item("fatty", "main", { satFatG: 9 }), item("b", "main", { sodiumMg: 500 })]);
    const swap = (from: string, seen: string[]) => chooseMeal(o, swapSlot(o, chooseMeal(o, { main: from }, Infinity)!, "main", ctx, seen)!, Infinity)!;
    const next = swap("a", ["a"]);
    expect(next.main!.id).toBe("b");
    expect(mealTotal(next).sodiumMg).toBe(500);
    expect(evaluateMeal(next, ctx)).toMatchObject({ sodiumExcessMg: -800, ok: true });
    expect(swap("b", ["a", "b"]).main!.id).toBe("a"); // 만족하는 것이 둘이면 둘 사이에서
    expect(swap("fatty", ["fatty"]).main!.id).toBe("a"); // 비교 후보에서 바꾸면 만족하는 것이 먼저

    const few = options([o.main[0], o.main[1], o.main[2]]);
    const from = (id: string, seen: string[]) => chooseMeal(few, swapSlot(few, chooseMeal(few, { main: id }, Infinity)!, "main", ctx, seen)!, Infinity)!;
    const second = from("a", ["a"]);
    expect(second.main!.id).toBe("fatty"); // 나트륨은 이내
    expect(evaluateMeal(second, ctx)).toMatchObject({ over: ["satFatG"], ok: false });
    const third = from("fatty", ["a", "fatty"]);
    expect(third.main!.id).toBe("salty");
    expect(evaluateMeal(third, ctx)).toMatchObject({ sodiumExcessMg: 700, ok: false });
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
