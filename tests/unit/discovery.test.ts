import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { dailyReference } from "@/lib/nutrition/reference";
import { defaultCompareId, lowCalorieFinding, menuCounts, sizePairs, widestGap } from "@/lib/plan/discovery";
import { chooseMeal, evaluateMeal, mealOptions } from "@/lib/plan/meal";
import type { AppData } from "@/lib/plan/types";

const real = appData as unknown as AppData;
const copy = () => structuredClone(real);
const cup = (d: AppData, name: string) => d.ramen.map((id) => d.products[id]).find((p) => p.name === name)!;
const women = dailyReference("female", "19-29");
const LOW = "food-instant-best-diet-meal";

describe("같은 GenRank 이름의 큰컵·작은컵", () => {
  it("이름이 여러 개 겹쳐도 한 쌍은 한 번만, 큰컵과 작은컵을 구분해 잇는다", () => {
    const pairs = sizePairs(real);
    expect(new Set(pairs.map((p) => `${p.large.id}|${p.small.id}`)).size).toBe(pairs.length);
    expect(pairs.map((p) => [p.large.name, p.small.name])).toEqual([
      ["신라면 큰사발", "신라면컵"],
      ["큰컵 불닭볶음면", "컵 불닭볶음면"],
      ["큰컵 삼양라면", "컵 삼양라면"],
    ]);
    expect(pairs[1].names.length).toBe(3); // 불닭볶음면은 GenRank 이름 3개가 같은 제품
    for (const p of pairs) {
      expect(p.large.nutrition!.packageAmount!).toBeGreaterThanOrEqual(90);
      expect(p.small.nutrition!.packageAmount!).toBeLessThan(90);
    }
  });
  it("비율은 1개 기준 값(100g당 값 × 무게)으로 낸다", () => {
    const [shin] = sizePairs(real);
    // 식약처 DB: 큰사발 114g·1,360mg/100g, 컵 65g·1,985mg/100g
    expect(shin.weight).toBeCloseTo(65 / 114, 6);
    expect(shin.sodium).toBeCloseTo((1985 * 65) / (1360 * 114), 3);
    for (const p of [shin.large, shin.small]) expect(p.nutrition!.perPackage!.sodiumMg!).toBeCloseTo((p.nutrition!.per100.sodiumMg! * p.nutrition!.packageAmount!) / 100, 0);
  });
  it("제품 값이 바뀌면 결과도 다시 계산되고, 값이 없으면 0으로 보지 않고 뺀다", () => {
    const d = copy();
    cup(d, "신라면컵").nutrition!.perPackage!.sodiumMg = 775.2;
    expect(sizePairs(d)[0].sodium).toBeCloseTo(0.5, 3);
    cup(d, "신라면컵").nutrition!.perPackage!.sodiumMg = null;
    expect(sizePairs(d).map((p) => p.small.name)).toEqual(["컵 불닭볶음면", "컵 삼양라면"]);
    expect(menuCounts(d, cup(d, "신라면컵"), women)).toBeNull();
    cup(d, "컵 삼양라면").nutrition!.packageAmount = null;
    expect(sizePairs(d)).toHaveLength(1);
  });
  it("AI 추천 이름에 크기가 적혀 있으면 짝으로 보지 않는다", () => {
    const d = copy();
    for (const n of ["신라면 큰사발", "신라면컵"]) cup(d, n).genrank = [{ name: "농심 신라면 큰사발 114g", slug: "x" }];
    expect(sizePairs(d).some((p) => p.large.name === "신라면 큰사발")).toBe(false);
  });
});

describe("컵에 따라 달라지는 다음 끼니 메뉴 수", () => {
  it("조합 수가 아니라 중복 없는 메인 메뉴 수다", () => {
    for (const name of ["신라면 큰사발", "신라면컵"]) {
      const c = cup(real, name);
      for (const m of menuCounts(real, c, women)!) {
        const o = mealOptions(real, m.style, 0);
        const ok = new Set<string>();
        for (const main of o.main)
          for (const side of o.side)
            for (const base of main.bowl ? [undefined] : o.base) {
              const meal = chooseMeal(o, { main: main.id, side: side.id, base: base?.id }, Infinity)!;
              if (evaluateMeal(meal, { eaten: c.nutrition!.perPackage!, reference: women }).sodiumExcessMg <= 0) {
                ok.add(main.name);
                break;
              }
            }
        expect([m.style, m.within, m.total]).toEqual([m.style, ok.size, new Set(o.main.map((i) => i.name)).size]);
      }
    }
  });
  it("차이가 가장 큰 방식을 고른다", () => {
    const n = (within: number, label: string) => ({ style: "cook" as const, label, within, total: 50 });
    expect(widestGap([n(9, "가"), n(5, "나")], [n(8, "가"), n(29, "나")])).toEqual({ label: "나", a: 5, b: 29, total: 50 });
  });
  it("처음 견줄 컵: 같은 이름의 다른 크기, 없으면 추천 답변이 가장 많은 다른 컵", () => {
    const pairs = sizePairs(real);
    expect(defaultCompareId(real, pairs, cup(real, "신라면컵").id)).toBe(cup(real, "신라면 큰사발").id);
    expect(defaultCompareId(real, pairs, cup(real, "신라면 건면 사발").id)).toBe(real.ramen[0]);
    expect(defaultCompareId({ ...real, ramen: [real.ramen[0]] }, [], real.ramen[0])).toBeNull();
  });
});

describe("저칼로리 질문", () => {
  it("그 질문에서 추천된 컵만 보고, 중간값과 직접 견준다", () => {
    const f = lowCalorieFinding(real)!;
    expect(f.cups.every((p) => p.mentions.some((m) => m.slug === LOW))).toBe(true);
    expect(f.reversed.map((p) => p.name)).toEqual(["신라면 건면 사발", "멸치칼국수 사발"]);
    const all = real.ramen.map((id) => real.products[id].nutrition!.perPackage!);
    expect(all.filter((v) => v.sodiumMg! > f.sodiumMedian).length).toBeLessThanOrEqual(f.listed / 2);
    expect(f.linkedNames).toBeLessThanOrEqual(f.names);
  });
  it("값이 바뀌거나 없으면 결과가 바뀐다", () => {
    const d = copy();
    cup(d, "신라면 건면 사발").nutrition!.perPackage!.sodiumMg = 100;
    cup(d, "멸치칼국수 사발").nutrition!.perPackage!.energyKcal = null;
    const f = lowCalorieFinding(d)!;
    expect(f.reversed).toEqual([]);
    expect(f.cups).toHaveLength(5);
    expect(f.listed).toBe(28);
  });
  it("새 주에 질문이나 추천이 없으면 지난 결과를 쓰지 않는다", () => {
    expect(lowCalorieFinding({ ...real, lowCalorie: null })).toBeNull();
    const d = copy();
    for (const id of d.ramen) d.products[id].mentions = d.products[id].mentions.filter((m) => m.slug !== LOW);
    expect(lowCalorieFinding(d)).toBeNull();
    // 새 주에 신라면이 추천되지 않아 목록에서 빠진 경우
    const next = { ...real, ramen: real.ramen.filter((id) => !real.products[id].name.startsWith("신라면")) };
    expect(sizePairs(next).map((p) => p.large.name)).toEqual(["큰컵 불닭볶음면", "큰컵 삼양라면"]);
  });
  it("화면 데이터에는 계산한 결과 숫자를 저장하지 않는다", () => {
    expect(Object.keys(real.lowCalorie!).sort()).toEqual(["linkedNames", "names", "slug"]);
  });
});
