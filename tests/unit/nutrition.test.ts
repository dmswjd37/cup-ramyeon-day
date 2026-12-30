import { describe, expect, it } from "vitest";
import { sumRecords } from "@/lib/nutrition/intake";
import { intakeOfProduct, scaleNutrients } from "@/lib/nutrition/normalize";
import { project, projectRow } from "@/lib/nutrition/projection";
import { dailyReference, type Reference } from "@/lib/nutrition/reference";
import { emptyNutrients, type Nutrients } from "@/lib/nutrition/types";
import type { ProductNutrition } from "@/lib/plan/types";

const n = (o: Partial<Nutrients>): Nutrients => ({ ...emptyNutrients(), ...o });

describe("하루 참고 기준", () => {
  it("19~29세 여성: 유형과 값", () => {
    const r = dailyReference("female", "19-29");
    expect(r.energyKcal).toMatchObject({ type: "EER", value: 2000 });
    expect(r.proteinG).toMatchObject({ type: "RNI", value: 55 });
    expect(r.sodiumMg).toMatchObject({ type: "CDRR", value: 2300 });
    expect(r.fiberG).toMatchObject({ type: "AI", value: 20 });
    expect(r.sugarG).toMatchObject({ type: "LIMIT", value: 100 }); // 2000×0.2÷4
    expect(r.carbG).toMatchObject({ type: "AMDR", range: { min: 250, max: 325 } });
  });
  it("18세 이하는 콜레스테롤 기준 없음, 남성 19~29세 식이섬유 30g", () => {
    expect(dailyReference("male", "15-18").cholesterolMg).toBeNull();
    expect(dailyReference("male", "19-29").fiberG?.value).toBe(30);
  });
});

describe("섭취량 정규화", () => {
  it("100g당 나트륨 1360 × 114g = 1550.4mg", () => {
    const r = scaleNutrients(n({ sodiumMg: 1360 }), { value: 100, unit: "g" }, { value: 114, unit: "g" });
    expect(r.values.sodiumMg).toBeCloseTo(1550.4);
  });
  it("값이 없으면 0이 아니라 null + 이유", () => {
    const r = scaleNutrients(n({ sodiumMg: 1360 }), { value: 100, unit: "g" }, { value: 114, unit: "g" });
    expect(r.values.proteinG).toBeNull();
    expect(r.issues.some((i) => i.key === "proteinG")).toBe(true);
  });
  it("단위가 다르면 계산하지 않는다", () => {
    const r = scaleNutrients(n({ sodiumMg: 10 }), { value: 100, unit: "g" }, { value: 200, unit: "mL" });
    expect(r.values.sodiumMg).toBeNull();
    expect(r.issues[0].key).toBe("*");
  });
  it("1개 무게를 모르면 계산하지 않는다, 식이섬유는 쓰지 않는다", () => {
    const p = { per100: { energyKcal: 440, proteinG: 8, fatG: 15, carbG: 64, sugarG: 2, sodiumMg: 1360, cholesterolMg: 0, satFatG: 7, transFatG: 0 }, unit: "g", packageAmount: 114 } as unknown as ProductNutrition;
    const ok = intakeOfProduct(p);
    expect(ok.values.energyKcal).toBeCloseTo(501.6);
    expect(ok.values.fiberG).toBeNull();
    expect(intakeOfProduct({ ...p, packageAmount: null }).values.sodiumMg).toBeNull();
  });
});

describe("기록 합산", () => {
  it("값 없는 기록은 더하지 않고 missing에 남긴다", () => {
    const t = sumRecords([
      { id: "a", name: "컵라면", values: n({ proteinG: 10 }) },
      { id: "b", name: "모르는 음료", values: n({ proteinG: null }) },
    ]);
    expect(t.total.proteinG).toBe(10);
    expect(t.missing.proteinG).toEqual(["모르는 음료"]);
  });
  it("기록이 없으면 0이 아니라 null", () => {
    const t = sumRecords([]);
    expect(t.total.sodiumMg).toBeNull();
    expect(t.recordCount).toBe(0);
  });
});

describe("예상 누적과 비율", () => {
  const ref = (value: number): Reference => ({ type: "RNI", value, range: null, basis: "" });
  it("명세 예시: 기준 60g, 기록 10g, 후보 25g → 35g, 58.3%", () => {
    const r = projectRow("proteinG", 10, 25, ref(60));
    expect(r.projected).toBe(35);
    expect(r.percent).toBe(58.3);
  });
  it("후보 값이 없으면 누적도 null", () => {
    expect(projectRow("proteinG", 10, null, ref(60)).projected).toBeNull();
  });
  it("후보를 안 고르면 기록만으로", () => {
    expect(projectRow("proteinG", 10, undefined, ref(60))).toMatchObject({ projected: 10, percent: 16.7 });
  });
  it("범위 기준: 아래·안·위", () => {
    const amdr: Reference = { type: "AMDR", value: null, range: { min: 33, max: 67 }, basis: "" };
    expect(projectRow("fatG", 17, 10, amdr).band).toBe("below");
    expect(projectRow("fatG", 17, 30, amdr).band).toBe("within");
    expect(projectRow("fatG", 17, 60, amdr)).toMatchObject({ band: "above", percent: 114.9 });
  });
  it("기준을 넘어도 비율만 준다(잘라내지 않음)", () => {
    expect(projectRow("sodiumMg", 1550, 1200, ref(2300)).percent).toBe(119.6);
  });
  it("같은 입력이면 같은 결과", () => {
    const r = dailyReference("female", "19-29");
    const a = project(n({ sodiumMg: 1550, proteinG: 9 }), n({ sodiumMg: 300, proteinG: 20 }), r);
    const b = project(n({ sodiumMg: 1550, proteinG: 9 }), n({ sodiumMg: 300, proteinG: 20 }), r);
    expect(a).toEqual(b);
  });
});
