/**
 * 기준량당 영양값 → 실제 섭취 영양량.
 * 섭취량(n) = 기준량당 값(n) × 먹은 양 ÷ 기준량. 값이 없으면 null, 단위가 다르면 계산하지 않는다.
 */
import type { ProductNutrition } from "../plan/types";
import { NUTRIENT_KEYS, emptyNutrients, type NutrientKey, type Nutrients } from "./types";

export interface Amount {
  value: number;
  unit: "g" | "mL";
}

export interface IntakeResult {
  values: Nutrients;
  /** 계산하지 못했거나 값이 없는 이유 */
  issues: { key: NutrientKey | "*"; reason: string }[];
}

export function scaleNutrients(perBasis: Partial<Nutrients>, basis: Amount, eaten: Amount | null): IntakeResult {
  const values = emptyNutrients();
  const issues: IntakeResult["issues"] = [];
  if (!eaten) return { values, issues: [{ key: "*", reason: "먹은 양(1개 무게)을 알 수 없어요" }] };
  if (eaten.unit !== basis.unit) return { values, issues: [{ key: "*", reason: `기준 단위(${basis.unit})와 먹은 양 단위(${eaten.unit})가 달라 계산하지 않았어요` }] };
  if (!(basis.value > 0) || !(eaten.value >= 0)) return { values, issues: [{ key: "*", reason: "기준량 또는 먹은 양이 올바르지 않아요" }] };
  const f = eaten.value / basis.value;
  for (const k of NUTRIENT_KEYS) {
    const x = perBasis[k];
    if (x === null || x === undefined) {
      issues.push({ key: k, reason: k === "fiberG" ? "식약처 DB의 식이섬유 항목은 필드 정의를 확인하기 전이라 쓰지 않아요" : "DB에 값이 없어요" });
      continue;
    }
    values[k] = x * f;
  }
  return { values, issues };
}

/** 앱 데이터의 제품 영양(100g·100mL당) → 1개를 다 먹었을 때. portion은 먹은 비율(1차는 1만 사용) */
export function intakeOfProduct(n: ProductNutrition, portion = 1): IntakeResult {
  const per = { ...n.per100, fiberG: null } as Partial<Nutrients>;
  const eaten = n.packageAmount === null ? null : { value: n.packageAmount * portion, unit: n.unit };
  return scaleNutrients(per, { value: 100, unit: n.unit }, eaten);
}
