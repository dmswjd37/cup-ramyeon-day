import { describe, expect, it } from "vitest";
import { dailyTargets } from "@/lib/plan/kdri";

describe("2025 한국인 영양소 섭취기준", () => {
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
