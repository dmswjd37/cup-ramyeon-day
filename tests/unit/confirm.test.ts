import { describe, expect, it } from "vitest";
import { confirmNutrition } from "@/lib/food/confirm";
import type { FoodItem } from "@/lib/food/nutrition";

const it_ = (code: string, maker: string, kcal: number, updatedAt: string): FoodItem => ({
  foodCode: code, name: "x", group: "가공식품", dbClass: null, category: null, maker, basis: "100g", weightRaw: null, updatedAt,
  nutrients: { energyKcal: kcal, proteinG: 1, fatG: 1, carbG: 1, sugarG: 1, fiberG: null, sodiumMg: 1, cholesterolMg: 0, satFatG: 0, transFatG: 0 },
});

describe("영양 정보 확정 규칙", () => {
  it("후보 1개", () => {
    expect(confirmNutrition("빈츠", [it_("a", "대륙", 563, "2026-05-07")])?.rule).toBe("single");
  });
  it("값이 모두 같으면 같은 제품", () => {
    const r = confirmNutrition("신라면", [it_("a", "(주)농심", 417, "2026-05-07"), it_("b", "(주)농심", 417, "2026-11-13")]);
    expect(r).toMatchObject({ rule: "identical-values", foodCode: "b", candidateCount: 2 });
  });
  it("한쪽에만 없는 항목은 다른 값으로 보지 않는다", () => {
    const [a, b] = [it_("a", "(주)농심", 417, "2026-05-07"), it_("b", "(주)농심", 417, "2026-11-13")];
    b.nutrients.fiberG = 3;
    expect(confirmNutrition("신라면", [a, b])?.rule).toBe("identical-values");
  });
  it("값이 다르면 최근 갱신 후보", () => {
    const r = confirmNutrition("마가렛트", [it_("a", "롯데", 500, "2026-07-13"), it_("b", "롯데", 509, "2026-11-13")]);
    expect(r).toMatchObject({ rule: "latest-update", foodCode: "b", updatedAt: "2026-11-13" });
  });
  it("이름에 제조사가 있으면 그 제조사 후보만 본다", () => {
    const r = confirmNutrition("농심 멸치칼국수", [it_("spc", "(주)에스피씨삼립", 350, "2026-12-01"), it_("ns", "(주)농심", 360, "2026-06-01")]);
    expect(r).toMatchObject({ foodCode: "ns", rule: "single" });
  });
  it("후보가 없으면 null", () => {
    expect(confirmNutrition("x", [])).toBeNull();
  });
});

describe("제조사 브랜드 불일치", () => {
  it("제조사 브랜드인데 맞는 후보가 없으면 확정하지 않는다", () => {
    expect(confirmNutrition("비비고 육개장", [it_("a", "삼양식품(주)", 400, "2026-01-01")])).toBeNull();
  });
  it("유통사 PB는 공장 이름이 달라도 확정한다", () => {
    expect(confirmNutrition("CU 7첩한상", [it_("a", "(주)원푸드림", 700, "2026-01-01")])?.rule).toBe("single");
  });
});

describe("판매 단위 무게", () => {
  it("값이 같은 후보 중 가장 작은 무게를 1개로 본다", () => {
    const a = { ...it_("a", "(주)농심", 400, "2026-05-14"), weightRaw: "548.000g" };
    const b = { ...it_("b", "(주)농심", 400, "2026-05-07"), weightRaw: "137.000g" };
    expect(confirmNutrition("사천짜파게티", [a, b])?.packageWeightRaw).toBe("137.000g");
  });
});
