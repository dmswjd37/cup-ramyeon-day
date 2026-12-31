import { describe, expect, it } from "vitest";
import { dailyTargets } from "@/lib/plan/kdri";
import { levelOf, nutrientStatus, topicJosa } from "@/lib/plan/status";

const v = (o: Partial<Record<string, number | null>>) =>
  ({ energyKcal: 485, proteinG: 10, fatG: 17, carbG: 73, sugarG: 2, sodiumMg: 1720, cholesterolMg: 0, satFatG: 8, transFatG: 0, ...o }) as never;

describe("영양 상태", () => {
  it("남은 몫으로 단계를 나눈다", () => {
    expect(levelOf(0.24)).toBe("넉넉");
    expect(levelOf(0.75)).toBe("빠듯");
    expect(levelOf(0.85)).toBe("거의 없음");
    expect(levelOf(1)).toBe("거의 없음"); // 기준과 같으면 아직 넘은 것이 아니다
    expect(levelOf(1.001)).toBe("넘었어요");
  });
  it("은/는", () => {
    expect(topicJosa("나트륨")).toBe("은");
    expect(topicJosa("나이대")).toBe("는");
  });
  it("큰컵 삼양라면 매운맛 · 19~29세 여성 → 열량은 넉넉, 나트륨은 빠듯, 단백질 45g 더", () => {
    const s = nutrientStatus(v({}), dailyTargets("female", "19-29"));
    expect(s.headline).toBe("열량은 넉넉, 나트륨은 빠듯해요");
    expect(s.proteinMoreG).toBe(45);
  });
  it("나트륨을 넘으면 넘었다고 말한다", () => {
    const s = nutrientStatus(v({ sodiumMg: 2500 }), dailyTargets("female", "19-29"));
    expect(s.headline).toBe("열량은 넉넉, 나트륨은 이미 넘었어요");
  });
  it("모두 넉넉하면", () => {
    expect(nutrientStatus(v({ sodiumMg: 300, satFatG: 1 }), dailyTargets("male", "19-29")).headline).toBe("아직 다 넉넉해요");
  });
});
