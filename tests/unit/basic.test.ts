/** 기본 추천(나이대·성별 없이)과 개인 기준 추천을 컵라면 29종 모두에서 확인한다 */
import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { readRecords, writeRecords } from "@/lib/keep/records";
import { ENERGY_SHARE, dailyReference } from "@/lib/nutrition/reference";
import { newlyRecommended, priceTag, tagBefore } from "@/lib/plan/cups";
import { AGE_GROUPS } from "@/lib/plan/kdri";
import { MEAL_STYLES, basicMeals, chooseMeal, evaluateMeal, leftSodium, mealNutrients, mealOptions, mealTotal, pickMeal, picksOf, planMeals, reroll, swapBasic, type Meal } from "@/lib/plan/meal";
import { mealCard, menuText } from "@/lib/plan/meal-card";
import type { AppData } from "@/lib/plan/types";

const data = appData as unknown as AppData;
const cups = data.ramen.map((id) => data.products[id]);
const SEEDS = Array.from({ length: 200 }, (_, i) => (i + 0.5) / 200);
const SLOTS = ["main", "base", "side"] as const;
const inPool = (plan: ReturnType<typeof basicMeals>, m: Meal) => plan.pool.get(m.main!.id)?.has(`${m.side?.id}|${m.base?.id ?? ""}`) ?? false;

describe("기본 추천", () => {
  for (const { key, label } of MEAL_STYLES) {
    const options = mealOptions(data, key, 0);
    const plan = basicMeals(options);

    it(`${label}: 메인이 10종 이상이고, 200번 뽑아 나온 것이 모두 후보 안이며 여러 가지다`, () => {
      expect(plan.pool.size).toBeGreaterThanOrEqual(10);
      const mains = new Set<string>();
      for (const seed of SEEDS) {
        const meal = pickMeal(mealOptions(data, key, seed), plan)!;
        expect(inPool(plan, meal)).toBe(true);
        mains.add(meal.main!.id);
        // 먹는 양이 확인된 음식만, 탄수화물·단백질·지방 비율 2가지 이상이 적정비율 안
        expect([meal.main, meal.base, meal.side].filter((i) => i?.portion)).toEqual([]);
        const n = mealNutrients(meal);
        const kcal = [n.carbG! * 4, n.proteinG! * 4, n.fatG! * 9];
        const whole = kcal[0] + kcal[1] + kcal[2];
        const shares = [ENERGY_SHARE.carbG, ENERGY_SHARE.proteinG, ENERGY_SHARE.fatG].filter((r, i) => (kcal[i] / whole) * 100 >= r.min && (kcal[i] / whole) * 100 <= r.max);
        expect(shares.length).toBeGreaterThanOrEqual(2);
      }
      expect(mains.size).toBeGreaterThanOrEqual(10);
    });

    it(`${label}: 다시 뽑기와 「다른 것」도 후보 안에서만, 그 자리만 바꾼다`, () => {
      for (const seed of SEEDS.slice(0, 40)) {
        const now = mealOptions(data, key, seed);
        const meal = pickMeal(now, plan)!;
        const again = chooseMeal(now, reroll(now, plan, meal)!, Infinity)!;
        expect(again.main!.id).not.toBe(meal.main!.id);
        expect(inPool(plan, again)).toBe(true);
        for (const slot of SLOTS) {
          if (!meal[slot]) continue;
          const picks = swapBasic(now, plan, meal, slot);
          if (!picks) continue;
          const next = chooseMeal(now, picks, Infinity)!;
          expect(next[slot]!.id).not.toBe(meal[slot]!.id);
          expect(inPool(plan, next)).toBe(true);
          if (slot !== "side") expect(next.side!.id).toBe(meal.side!.id);
          if (slot !== "main") expect(next.main!.id).toBe(meal.main!.id);
        }
      }
    });
  }

  it("조건에 맞는 메인이 5종보다 적으면 조건을 풀어 채우고, 조합이 없으면 비운다", () => {
    const options = mealOptions(data, "simple", 0);
    const fat = options.main.map((m) => ({ ...m, values: { ...m.values, carbG: null } }));
    expect(basicMeals({ ...options, main: fat }).pool.size).toBeGreaterThanOrEqual(5);
    const few = basicMeals({ ...options, main: options.main.slice(0, 3) });
    expect(few.pool.size).toBe(3);
    expect(basicMeals({ base: [], main: [], side: [] }).pool.size).toBe(0);
  });

  it("컵라면 29종 모두: 합계는 라면과 식판을 그대로 더한 값이고, 그림 글에 하루 기준 이야기가 없다", () => {
    expect(cups).toHaveLength(data.ramen.length);
    // 기본 추천 후보는 컵라면과 상관없으므로 방식마다 한 번만 만든다
    const plans = MEAL_STYLES.map(({ key }) => ({ options: mealOptions(data, key, 0.3), plan: basicMeals(mealOptions(data, key, 0)) }));
    for (const ramen of cups) {
      const eaten = ramen.nutrition!.perPackage!;
      expect(eaten.sodiumMg, ramen.name).not.toBeNull();
      for (const { options, plan } of plans) {
        const meal = pickMeal(options, plan)!;
        const card = mealCard({ ramen, meal, fit: null, weekStart: data.weekStart, label: (s) => s });
        expect(card.compare).toBeNull();
        expect(card.meal.sodiumMg).toBeCloseTo(mealTotal(meal).sodiumMg);
        const text = menuText(card);
        expect(text).toContain(`나트륨 ${Math.round(eaten.sodiumMg! + mealTotal(meal).sodiumMg).toLocaleString("ko-KR")}mg`);
        expect(text).not.toMatch(/기준|비교용|%/);
      }
    }
  });
});

describe("개인 기준 추천", () => {
  // 29종 × 14가지 기준 × 방식. 「조금 요리할래」는 조합이 많아 나트륨 기준이 다른 세 사람만 본다
  const people = AGE_GROUPS.flatMap((age) => (["female", "male"] as const).map((sex) => ({ age, sex, reference: dailyReference(sex, age) })));
  it.each(MEAL_STYLES.map((s) => [s.label, s.key] as const))("%s: 29종 모두 식판이 나오고, 기준 이내 후보가 있으면 넘는 것을 뽑지 않는다", (_, key) => {
    const options = mealOptions(data, key, 0);
    const shuffled = mealOptions(data, key, 0.7);
    const who = key === "cook" ? people.filter((p) => p.sex === "female" && ["19-29", "65-74", "75+"].includes(p.age)) : people;
    for (const ramen of cups)
      for (const p of who) {
        const ctx = { eaten: ramen.nutrition!.perPackage!, reference: p.reference };
        const plan = planMeals(options, ctx);
        const meal = pickMeal(shuffled, plan)!;
        expect(meal, `${ramen.name} ${p.age} ${p.sex}`).not.toBeNull();
        const fit = evaluateMeal(meal, ctx);
        expect(fit.sodiumExcessMg).toBeCloseTo(mealTotal(meal).sodiumMg - leftSodium(ctx), 0);
        if (plan.within) expect(fit.sodiumExcessMg, `${ramen.name} ${p.age}`).toBeLessThanOrEqual(0.1);
        expect(chooseMeal(shuffled, picksOf(meal), Infinity)).toEqual(meal);
      }
  }, 30_000);
});

describe("재방문", () => {
  it("먹는 방식은 저장하기로 한 사람만 적고, 전에 저장한 기록은 그대로 읽는다", () => {
    const old = '{"v":1,"recent":["신라면컵"],"reference":null,"trays":[]}';
    expect(writeRecords(readRecords(old).records)).toBe(old);
    const kept = readRecords('{"v":1,"recent":[],"reference":null,"trays":[],"style":"buy"}');
    expect(kept).toMatchObject({ state: "ok", records: { style: "buy" } });
    expect(readRecords(writeRecords({ ...kept.records, style: undefined })).records.style).toBeUndefined();
    expect(readRecords('{"v":1,"recent":["신라면컵"],"reference":null,"trays":[],"style":"없는방식"}')).toMatchObject({ state: "repaired", records: { recent: ["신라면컵"] } });
  });

  it("가격표의 지난 수는 같은 질문, 같은 답변 수끼리 견준 자료가 있을 때만 나온다", () => {
    const cup = cups.find((p) => p.name === "신라면 큰사발")!;
    const tag = priceTag(cup, null)!;
    const total = data.questions[tag.slug].answers;
    const change = { name: "농심 신라면", question: tag.slug, total, before: tag.answers - 2, after: tag.answers };
    const week = (answers: object[], list: object[] = []) => ({ ...data, news: { answers, cups: list } }) as unknown as AppData;
    expect(tagBefore({ ...data, news: null } as unknown as AppData, cup, tag)).toBeNull();
    expect(newlyRecommended({ ...data, news: null } as unknown as AppData, cup)).toBe(false);
    expect(tagBefore(week([change]), cup, tag)).toBe(tag.answers - 2);
    for (const other of [{ question: "다른-질문" }, { total: total + 1 }, { after: tag.answers - 1 }, { name: "다른 이름" }]) expect(tagBefore(week([{ ...change, ...other }]), cup, tag)).toBeNull();
    expect(newlyRecommended(week([], [{ name: cup.name, change: "in", cause: "genrank" }]), cup)).toBe(true);
    // 우리가 목록을 고친 것은 새 추천이라고 하지 않는다
    expect(newlyRecommended(week([], [{ name: cup.name, change: "in", cause: "scope" }]), cup)).toBe(false);
  });
});
