/** 영양 DB의 기준량(100g·100mL)당 값 → 1개(포장) 값 */
import type { NutritionValues } from "../plan/types";

/** 라면 1개가 이보다 무거우면 묶음 무게로 보고 1개 무게를 모르는 것으로 둔다 */
const MAX_NOODLE_G = 300;
/** 1개 이 무게 이상이면 큰컵. 화면에서 나누려고 정한 값이며 공식 구분이 아니다 */
const BIG_CUP_G = 90;

export function parseAmount(raw: string | null | undefined): { value: number; unit: "g" | "mL" } | null {
  const m = raw?.trim().match(/^([\d,]+(?:\.\d+)?)\s*(g|mL)$/i);
  const value = m ? Number(m[1].replace(/,/g, "")) : 0;
  return m && value > 0 ? { value, unit: m[2].toLowerCase() === "g" ? "g" : "mL" } : null;
}

/** 값이 없으면 null 그대로, 0은 0 그대로. 소수 첫째 자리까지 */
export function perPackage(per100: NutritionValues, amount: number): NutritionValues {
  const scale = (x: number | null) => (x === null ? null : Math.round(((x * amount) / 100) * 10) / 10);
  return Object.fromEntries(Object.entries(per100).map(([k, x]) => [k, scale(x)])) as unknown as NutritionValues;
}

/** 1개 무게(용량). 기준량과 단위가 다르거나 묶음 무게로 보이면 null */
export function packageAmount(weightRaw: string | null | undefined, unit: "g" | "mL", category: string | null): number | null {
  const w = parseAmount(weightRaw);
  if (!w || w.unit !== unit || (category === "면류" && w.value > MAX_NOODLE_G)) return null;
  return w.value;
}

/**
 * 포장이 공식 1회 섭취참고량(NUTRI_AMOUNT_SERVING)의 2배 이상인지. 1인분을 추정하지는 않는다.
 * "1식"이나 종류별로 여러 값이 적힌 것은 비교할 수 없어 false.
 */
export function isMultiServing(amount: number, servingRef: string | null | undefined): boolean {
  const n = servingRef?.match(/\d+(?:\.\d+)?(?=\s*(?:g|ml))/gi);
  return n?.length === 1 && amount >= Number(n[0]) * 2;
}

export const cupSizeOf = (amount: number): "큰컵" | "작은컵" => (amount >= BIG_CUP_G ? "큰컵" : "작은컵");
