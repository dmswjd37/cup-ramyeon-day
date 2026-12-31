import { describe, expect, it } from "vitest";
import { AGE_GROUPS, dailyTargets } from "@/lib/plan/kdri";
import { dailyReference } from "@/lib/nutrition/reference";

describe("2025 한국인 영양소 섭취기준", () => {
  it("모든 나이대·성별: 원문 요약표(xii·xiii·xix쪽)의 열량·단백질·나트륨·식이섬유", () => {
    const table = {
      male: { energy: [2500, 2700, 2600, 2500, 2200, 2000, 1900], protein: [60, 65, 65, 65, 60, 60, 60], fiber: [25, 25, 30, 30, 30, 30, 30] },
      female: { energy: [2000, 2000, 2000, 1900, 1700, 1600, 1500], protein: [55, 55, 55, 50, 50, 50, 50], fiber: [20, 20, 20, 20, 25, 25, 25] },
    };
    const sodium = [2300, 2300, 2300, 2300, 2300, 1900, 1800];
    for (const sex of ["male", "female"] as const)
      AGE_GROUPS.forEach((age, i) => {
        const r = dailyReference(sex, age);
        expect([r.energyKcal, r.proteinG, r.fiberG, r.sodiumMg].map((x) => [x!.type, x!.value])).toEqual([["EER", table[sex].energy[i]], ["RNI", table[sex].protein[i]], ["AI", table[sex].fiber[i]], ["CDRR", sodium[i]]]);
      });
  });
  it("요약표 값: 남자 19~29세", () => {
    const t = dailyTargets("male", "19-29");
    expect(t).toMatchObject({ energyKcal: 2600, proteinG: 65, sodiumMgMax: 2300, cholesterolMgMax: 300 });
    expect(t.carbG).toEqual({ min: 325, max: 423 });
    expect(t.fatG).toEqual({ min: 43, max: 87 });
    expect(t.satFatGMax).toBe(20.2);
  });
  it("요약표 값: 여자 65~74세 나트륨 1,900mg", () => {
    expect(dailyTargets("female", "65-74")).toMatchObject({ energyKcal: 1600, proteinG: 50, sodiumMgMax: 1900 });
  });
  it("청소년은 포화지방 8% 미만, 콜레스테롤 기준 없음", () => {
    const t = dailyTargets("female", "15-18");
    expect(t.satFatGMax).toBe(17.8);
    expect(t.cholesterolMgMax).toBeNull();
  });
});
