import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { withAllNutrients } from "@/lib/food/cache";
import { NUTRIENT_FIELDS, toFoodItem, toNumber } from "@/lib/food/nutrition";
import { cupSizeOf, isMultiServing, packageAmount, parseAmount, perPackage } from "@/lib/food/portion";
import type { AppData } from "@/lib/plan/types";

const data = appData as unknown as AppData;
const product = (name: string) => data.products[data.ramen.find((id) => data.products[id].name === name)!];

describe("영양 DB 값 읽기(공식 명세 15127578)", () => {
  it("항목 번호: 열량 1, 단백질 3, 지방 4, 탄수화물 6, 당류 7, 식이섬유 8, 나트륨 13, 콜레스테롤 23, 포화 24, 트랜스 25", () => {
    expect(NUTRIENT_FIELDS).toEqual({ energyKcal: "AMT_NUM1", proteinG: "AMT_NUM3", fatG: "AMT_NUM4", carbG: "AMT_NUM6", sugarG: "AMT_NUM7", fiberG: "AMT_NUM8", sodiumMg: "AMT_NUM13", cholesterolMg: "AMT_NUM23", satFatG: "AMT_NUM24", transFatG: "AMT_NUM25" });
    const i = toFoodItem({ FOOD_CD: "x", FOOD_NM_KR: "컵누들", SERVING_SIZE: "100g", AMT_NUM8: "1.10", AMT_NUM13: "2,354.000", AMT_NUM4: "0.00", AMT_NUM24: "" });
    expect(i.nutrients).toMatchObject({ fiberG: 1.1, sodiumMg: 2354, fatG: 0, satFatG: null });
  });
  it("빈 칸은 null, 0은 0. 예전 캐시에 없는 항목은 null", () => {
    expect([toNumber(""), toNumber("0.00"), toNumber(null)]).toEqual([null, 0, null]);
    expect(withAllNutrients({ sodiumMg: 0 })).toMatchObject({ sodiumMg: 0, satFatG: null, fiberG: null });
  });
});

describe("100g당 → 1개", () => {
  const per100 = withAllNutrients({ energyKcal: 439, sodiumMg: 1360, fatG: 0, satFatG: 7.02 });
  it("무게를 곱해 소수 첫째 자리까지 반올림하고, 0과 없음을 지킨다", () => {
    expect(perPackage(per100, 114)).toMatchObject({ energyKcal: 500.5, sodiumMg: 1550.4, satFatG: 8, fatG: 0, sugarG: null });
  });
  it("무게 읽기: 단위가 다르거나 묶음 무게면 1개 무게를 모르는 것으로", () => {
    expect(parseAmount("114.000g")).toEqual({ value: 114, unit: "g" });
    expect(parseAmount("250.00mL")).toEqual({ value: 250, unit: "mL" });
    expect([parseAmount(null), parseAmount("0g"), parseAmount("1봉지")]).toEqual([null, null, null]);
    expect(packageAmount("250mL", "g", null)).toBeNull();
    expect(packageAmount("548g", "g", "면류")).toBeNull();
    expect(packageAmount("500g", "g", "즉석식품류")).toBe(500);
  });
  it("큰컵과 작은컵은 서로 다른 DB 항목의 값을 쓴다", () => {
    const [big, small] = [product("큰컵 불닭볶음면"), product("컵 불닭볶음면")];
    expect([big.cupSize, small.cupSize]).toEqual(["큰컵", "작은컵"]);
    expect(big.nutrition!.foodCode).not.toBe(small.nutrition!.foodCode);
    expect([big.nutrition!.packageAmount, small.nutrition!.packageAmount]).toEqual([105, 70]);
    expect(big.nutrition!.perPackage!.sodiumMg).toBeGreaterThan(small.nutrition!.perPackage!.sodiumMg!);
    expect([cupSizeOf(90), cupSizeOf(89.9)]).toEqual(["큰컵", "작은컵"]);
  });
  it("포장과 공식 1회 섭취참고량: 2배 이상일 때만, 값이 하나로 적힌 것만 비교한다", () => {
    expect([isMultiServing(460, "210g"), isMultiServing(500, "250ml(g)"), isMultiServing(230, "210g")]).toEqual([true, true, false]);
    for (const ref of ["1식", null, "드레싱 15g, 덮밥소스 165g"]) expect(isMultiServing(460, ref)).toBe(false);
  });
  it("다시 받은 값: 포화·콜레스테롤·트랜스지방은 모든 제품에 있고, 식이섬유는 DB에 있는 것만 있다", () => {
    const values = [...data.ramen.map((id) => data.products[id].nutrition!.per100), ...data.meal.items.filter((i) => i.db).map((i) => i.values)];
    expect(values).toHaveLength(138);
    for (const v of values) {
      for (const k of ["satFatG", "cholesterolMg", "transFatG"] as const) expect(v[k]).not.toBeNull();
      expect(v.satFatG!).toBeLessThanOrEqual(v.fatG! + 0.1);
      if (v.fiberG !== null) expect(v.fiberG).toBeLessThanOrEqual(v.carbG! + 0.1);
    }
    expect(values.filter((v) => v.fiberG !== null)).toHaveLength(17);
    expect(product("누들핏 육개장사발면맛").nutrition!.perPackage!.fiberG).toBe(1.5); // 4.2g × 35.5g
    expect(product("신라면 큰사발").nutrition!.perPackage!.fiberG).toBeNull();
  });
  it("화면 데이터의 1개 값 = 100g당 값 × 무게", () => {
    for (const id of data.ramen) {
      const n = data.products[id].nutrition!;
      expect(n.perPackage, n.dbName).toEqual(perPackage(n.per100, n.packageAmount!));
    }
  });
});
