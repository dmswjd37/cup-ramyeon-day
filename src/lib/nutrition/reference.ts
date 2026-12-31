/**
 * 하루 영양 참고 기준과 그 유형. 출처: docs/2025+KDRI_국문요약본.pdf (2025 한국인 영양소 섭취기준 요약표)
 * - 에너지 필요추정량, 식이섬유 충분섭취량: 요약표 xii쪽
 * - 단백질 권장섭취량: xiii쪽 / 나트륨 만성질환위험감소섭취량: xix쪽
 * - 에너지적정비율(탄수화물 50~65%, 지방 15~30%, 포화지방산 7% 미만(청소년 8% 미만), 트랜스지방산 1% 미만),
 *   콜레스테롤 300mg/일 미만 권고(19세 이상), 총당류 에너지의 20% 이내: xi쪽
 * 신체활동 수준은 요약표에 저활동 필요추정량만 있어 "저활동"으로 고정한다(활동적·매우 활동적 값은 원문 확인 전 미사용).
 */
import { dailyTargets, type AgeGroup, type Sex } from "../plan/kdri";
import type { NutrientKey } from "./types";

export type ReferenceType =
  | "EER" // 에너지 필요추정량
  | "RNI" // 권장섭취량
  | "AI" // 충분섭취량
  | "AMDR" // 에너지적정비율(범위)
  | "CDRR" // 만성질환위험감소섭취량
  | "LIMIT"; // 에너지 비율 상한·권고 상한(이 값 미만/이내)

export interface Reference {
  type: ReferenceType;
  /** 단일 값 기준(EER·RNI·AI·CDRR·LIMIT) */
  value: number | null;
  /** 범위 기준(AMDR) */
  range: { min: number; max: number } | null;
  /** 근거 한 줄 */
  basis: string;
}

/** 에너지적정비율(%): 탄수화물·단백질·지방이 섭취 열량에서 차지하는 비율. 12세 이상 남녀 모두 같다. 요약표 xi쪽 */
export const ENERGY_SHARE = { carbG: { min: 50, max: 65 }, proteinG: { min: 10, max: 20 }, fatG: { min: 15, max: 30 } } as const;

/** 식이섬유 충분섭취량(g/일), 요약표 xii쪽 */
const FIBER_AI: Record<Sex, Record<AgeGroup, number>> = {
  male: { "12-14": 25, "15-18": 25, "19-29": 30, "30-49": 30, "50-64": 30, "65-74": 30, "75+": 30 },
  female: { "12-14": 20, "15-18": 20, "19-29": 20, "30-49": 20, "50-64": 25, "65-74": 25, "75+": 25 },
};

export type Activity = "저활동";

export function dailyReference(sex: Sex, age: AgeGroup, activity: Activity = "저활동"): Record<NutrientKey, Reference | null> {
  void activity;
  const t = dailyTargets(sex, age);
  const one = (type: ReferenceType, value: number, basis: string): Reference => ({ type, value, range: null, basis });
  return {
    energyKcal: one("EER", t.energyKcal, "에너지 필요추정량(저활동)"),
    carbG: { type: "AMDR", value: null, range: t.carbG, basis: "에너지적정비율 50~65%" },
    proteinG: one("RNI", t.proteinG, "권장섭취량"),
    fatG: { type: "AMDR", value: null, range: t.fatG, basis: "에너지적정비율 15~30%" },
    satFatG: one("LIMIT", t.satFatGMax, `에너지의 ${["12-14", "15-18"].includes(age) ? 8 : 7}% 미만`),
    transFatG: one("LIMIT", t.transFatGMax, "에너지의 1% 미만"),
    cholesterolMg: t.cholesterolMgMax === null ? null : one("LIMIT", t.cholesterolMgMax, "300mg/일 미만 권고(19세 이상)"),
    sodiumMg: one("CDRR", t.sodiumMgMax, "만성질환위험감소섭취량"),
    sugarG: one("LIMIT", Math.round((t.energyKcal * 0.2) / 4), "총당류 에너지의 20% 이내"),
    fiberG: one("AI", FIBER_AI[sex][age], "충분섭취량"),
  };
}
