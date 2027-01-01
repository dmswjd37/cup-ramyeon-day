import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import liveData from "../../src/data/app-data.json";
import { dailyReference } from "@/lib/nutrition/reference";
import { MEAL_STYLES, evaluateMeal, mealOptions, pickMeal, planMeals, type Meal } from "@/lib/plan/meal";
import { mealCard, menuText, textWidth, wrap } from "@/lib/plan/meal-card";
import { displayName } from "@/lib/plan/recommend";
import { amountOf, checkedCount, ingredientGroups, linesOf, parseIngredients, shoppingList, shoppingText } from "@/lib/plan/shopping";
import type { AppData, MealItem } from "@/lib/plan/types";

const data = appData as unknown as AppData;
const item = (name: string) => data.meal.items.find((i) => i.name === name)!;
const dish = (name: string, ingredients: string): MealItem => ({ ...item("홍합 배춧국"), id: `recipe:${name}`, name, recipe: { way: "끓이기", ingredients, steps: ["끓인다."] } });
const meal = (main: MealItem, side: MealItem | null = null, base: MealItem | null = null): Meal => ({ main, side, base });
const pairs = (text: string) => parseIngredients(text).items.map((i) => [i.name, i.amount]);
const letters = (s: string) => (s.match(/[\p{L}\p{N}]/gu) ?? []).sort().join("");

describe("재료 원문 나누기", () => {
  it("이름과 양, 괄호 안 쉼표, 부위, 구분 글자", () => {
    expect(pairs("북엇국 / 북어채 25g(15개), 사과 30g(1/5개), / 물 300ml(1½컵)")).toEqual([["북어채", "25g(15개)"], ["사과", "30g(1/5개)"], ["물", "300ml(1½컵)"]]);
    expect(pairs("연어(훈제연어, 120g), 파프리카(노랑, 빨강 각 1개), 다시마(5×5cm, 2장)")).toEqual([["연어(훈제연어)", "120g"], ["파프리카", "노랑, 빨강 각 1개"], ["다시마", "5×5cm, 2장"]]);
    expect(pairs("[ 2인분 ] 김치(¼포기) / - 소스 : 꿀(10g) / 양념 맛술(10g)")).toEqual([["김치", "¼포기"], ["꿀", "10g"], ["맛술", "10g"]]);
    expect(pairs("주재료: 쇠고기등심 60, 달래 5 양념장: 간장 4")).toEqual([["쇠고기등심", "60"], ["달래", "5"], ["간장", "4"]]);
  });
  it("원문의 오타와 빠진 기호", () => {
    expect(pairs("표고버섯, 8g, 케찹 5g,10g")).toEqual([["표고버섯", "8g"], ["케찹", "5g, 10g"]]);
    expect(pairs("대파 2.5g 다진 마늘 1.25g, 후춧가루(0.5g")).toEqual([["대파", "2.5g"], ["다진 마늘", "1.25g"], ["후춧가루", "0.5g"]]);
    expect(pairs("타임 0.5g *선택:황설탕 1g, 소금적당량, 표고버섯 기둥")).toEqual([["타임", "0.5g"], ["(선택) 황설탕", "1g"], ["소금", "적당량"], ["표고버섯 기둥", null]]);
    expect(pairs(".")).toEqual([]);
  });
  it("모든 실제 레시피에서 글자가 하나도 빠지거나 늘지 않는다", () => {
    for (const d of [data, liveData as unknown as AppData])
      for (const i of d.meal.items) {
        if (!i.recipe) continue;
        const { items, headings } = parseIngredients(i.recipe.ingredients);
        expect(letters([...items.map((x) => x.name + (x.amount ?? "")), ...headings].join("")), i.name).toBe(letters(i.recipe.ingredients));
      }
  });
  it("구분으로 보고 뺀 글자에는 양이 들어 있지 않다", () => {
    for (const i of data.meal.items) if (i.recipe) for (const h of parseIngredients(i.recipe.ingredients).headings) expect(h.replace(/\d+\s*인\s*분/, "")).not.toMatch(/\d/);
  });
});

describe("장보기 목록", () => {
  it("요리: 즉석밥은 제품, 레시피는 재료와 조리 순서. 물은 빼고 알린다", () => {
    const soup = item("된장국");
    const list = shoppingList(meal(item("맛간장삼치구이"), soup, item("햇반")), "cook");
    expect(list.products).toMatchObject([{ name: "햇반", amount: "210g" }]);
    expect(list.recipes.map((r) => r.name)).toEqual(["맛간장삼치구이", "된장국"]);
    expect(list.recipes[1].steps).toEqual(soup.recipe!.steps);
    expect(list.water).toBe(true);
    expect(list.ingredients.some((l) => l.name === "물")).toBe(false);
    // 두 레시피에 모두 있는 대파: 100g + 10g(5cm)
    expect(list.ingredients.find((l) => l.name === "대파")).toMatchObject({ amount: "110g", note: "sum", uses: [{ menu: "맛간장삼치구이" }, { menu: "된장국" }] });
  });
  it("요리별로 묶고, 함께 쓰는 재료는 한 번만 적는다", () => {
    const list = shoppingList(meal(dish("가", "두부 100g, 무 10g"), dish("나", "[2인분] 두부 50g, 파 5g")), "cook");
    expect(ingredientGroups(list).map((g) => [g.title, g.note, g.lines.map((l) => l.name)])).toEqual([
      ["「가」 재료", "재료가 몇 인분인지 적혀 있지 않아요", ["무"]],
      ["「나」 재료", "재료는 2인분", ["파"]],
      ["두 요리에 함께 쓰는 재료", null, ["두부"]],
    ]);
    expect(shoppingText(list, {}).match(/두부/g)).toHaveLength(1);
  });
  it("단위가 다르거나 양을 모르면 더하지 않고, 원문을 그대로 둔다", () => {
    const list = shoppingList(meal(dish("가", "두부 100g, 달걀 1개, 소금 약간, 마늘 2, 다진 마늘 3g, 파 1g, 파 2g"), dish("나", "두부 50ml, 달걀 30g, 소금 1g, 다진마늘 2g, 깨")), "cook");
    const by = (n: string) => list.ingredients.find((l) => l.name === n)!;
    expect(by("두부")).toMatchObject({ amount: "100g + 50ml", note: "mixed" });
    expect(by("달걀")).toMatchObject({ amount: "1개 + 30g", note: "mixed" });
    expect(by("소금")).toMatchObject({ amount: "약간 + 1g", note: "mixed" });
    expect(by("마늘")).toMatchObject({ amount: "2", note: "unit" });
    expect(by("다진 마늘")).toMatchObject({ amount: "5g", note: "sum" });
    expect(by("파")).toMatchObject({ amount: "3g", note: "sum" });
    expect(by("깨")).toMatchObject({ amount: null, note: "unknown" });
    expect(new Set(list.ingredients.map((l) => l.key)).size).toBe(list.ingredients.length);
  });
  it("인분은 원문에 적힌 것만, 재료가 없으면 없다고 한다", () => {
    const list = shoppingList(meal(item("단호박 양고기볶음"), item("된장국")), "cook");
    expect(list.recipes.map((r) => r.servings)).toEqual(["2인분", null]);
    const blank = data.meal.items.find((i) => i.recipe && !/\p{L}/u.test(i.recipe.ingredients))!;
    expect(shoppingText(shoppingList(meal(blank), "cook"), {})).toContain("재료가 레시피 DB에 적혀 있지 않아요");
  });
  it("간단히·사서: 고른 제품의 이름과 용량만. 가격·재고·조리 시간은 없다", () => {
    for (const s of ["simple", "buy"] as const) {
      const o = mealOptions(data, s, 0.4);
      for (const main of o.main) {
        const m = meal(main, o.side[0], main.bowl ? null : o.base[0]);
        const list = shoppingList(m, s);
        expect(list.ingredients).toEqual([]);
        expect(list.products.map((l) => [l.name, l.amount])).toEqual([main, ...(main.bowl ? [] : [o.base[0]]), o.side[0]].map((i) => [displayName(i.name), i.amount]));
        expect(shoppingText(list, {})).not.toMatch(/\d원|재고|전자레인지|데우|가열/);
      }
    }
  });
  it("메뉴가 바뀌면 이전 재료는 없고, 남는 재료의 체크는 이어진다", () => {
    const [a, b] = [dish("가", "두부 100g, 무 10g"), dish("나", "두부 30g, 파 5g")];
    const before = shoppingList(meal(a), "cook");
    const checked = Object.fromEntries(linesOf(before).map((l) => [l.key, amountOf(l)]));
    const after = shoppingList(meal(b), "cook");
    expect(after.ingredients.map((l) => l.name)).toEqual(["두부", "파"]);
    expect(checkedCount(after, checked)).toBe(1);
    expect(shoppingText(after, checked)).toContain("☑ 두부 30g\n☐ 파 5g");
    expect(shoppingText(after, checked)).not.toContain("무 ");
  });
});

describe("식판 그림 내용", () => {
  const ramen = data.products[data.ramen[0]];
  const cardFor = (m: Meal, sex: "male" | "female", age: "19-29" | "75+") => {
    const fit = evaluateMeal(m, { eaten: ramen.nutrition!.perPackage!, reference: dailyReference(sex, age) });
    return { fit, card: mealCard({ ramen, meal: m, fit, weekStart: data.weekStart, label: (s) => s }) };
  };
  it("컵라면, 메뉴, 영양값, 측정 주, 출처. 기준을 넘으면 비교용과 이유", () => {
    const { card } = cardFor(meal(item("혜자로운 도시락"), item("햇반")), "female", "19-29");
    expect(card.compare).toContain("나트륨");
    const text = menuText(card);
    for (const s of ["비교용 한 끼", "신라면 큰사발", "혜자로운 도시락", "2026-12-27 주", "식약처"]) expect(text).toContain(s);
    expect(text).not.toContain("레시피 DB");
  });
  it("나이대·성별·하루 기준값이 들어가지 않는다", () => {
    for (const s of MEAL_STYLES)
      for (const [sex, age] of [["female", "19-29"], ["male", "75+"]] as const) {
        const reference = dailyReference(sex, age);
        const plan = planMeals(mealOptions(data, s.key, 0), { eaten: ramen.nutrition!.perPackage!, reference });
        const { card, fit } = cardFor(pickMeal(mealOptions(data, s.key, 0.2), plan)!, sex, age);
        expect(card.compare === null).toBe(fit.ok);
        const all = JSON.stringify(card) + menuText(card);
        expect(all).not.toMatch(/여성|남성|세 |female|male|19-29|75\+/);
        expect(all).not.toContain(new Intl.NumberFormat("ko-KR").format(reference.sodiumMg!.value!));
      }
  });
  it("모든 메뉴·컵 이름이 칸 안에 잘리지 않고 들어간다", () => {
    for (const i of data.meal.items) {
      const [em, max] = i.bowl ? [520 / 42, 3] : i.slot === "main" ? [912 / 42, 3] : i.styles.includes("buy") ? [334 / 36, 3] : [427 / 34, 3];
      const lines = wrap(displayName(i.name), em, max);
      expect(lines.join(""), i.name).not.toContain("…");
      for (const l of lines) expect(textWidth(l)).toBeLessThanOrEqual(em);
    }
    for (const id of data.ramen) expect(wrap(displayName(data.products[id].name), 760 / 46, 2).join("")).not.toContain("…");
    expect(wrap("아주아주아주긴이름", 4, 2)).toEqual(["아주아주", "아주긴…"]);
  });
});
