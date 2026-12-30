/**
 * 예상 누적 영양량과 하루 참고 기준 대비 비율. 다음 끼니 목표량(하루÷3 등)은 만들지 않는다.
 * 예상 누적(n) = 기록 합계(n) + 후보(n). 어느 한쪽이 null이면 null.
 * 비율(n) = 예상 누적(n) ÷ 기준값(n) × 100. 범위 기준(AMDR)은 위쪽 끝 기준 비율과 함께 아래·안·위 구간을 준다.
 * 비율은 참고 정보이며, 넘었거나 못 미쳤다고 판정·권고하지 않는다(문구는 화면 쪽 책임).
 */
import type { Reference } from "./reference";
import { NUTRIENT_KEYS, type NutrientKey, type Nutrients } from "./types";

export type Band = "below" | "within" | "above";

export interface ProjectionRow {
  key: NutrientKey;
  recorded: number | null;
  candidate: number | null;
  projected: number | null;
  reference: Reference | null;
  /** 단일 값 기준이면 그 값, 범위 기준이면 위쪽 끝 대비 % */
  percent: number | null;
  /** 범위 기준(AMDR)일 때만 */
  band: Band | null;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function projectRow(key: NutrientKey, recorded: number | null, candidate: number | null | undefined, reference: Reference | null): ProjectionRow {
  // 후보가 없으면(undefined) 지금까지 기록만으로 계산한다
  const projected = candidate === undefined ? recorded : recorded === null || candidate === null ? null : recorded + candidate;
  let percent: number | null = null;
  let band: Band | null = null;
  if (projected !== null && reference) {
    if (reference.range) {
      percent = round1((projected / reference.range.max) * 100);
      band = projected < reference.range.min ? "below" : projected > reference.range.max ? "above" : "within";
    } else if (reference.value) percent = round1((projected / reference.value) * 100);
  }
  return { key, recorded, candidate: candidate ?? null, projected, reference, percent, band };
}

export function project(recorded: Nutrients, candidate: Nutrients | null, reference: Record<NutrientKey, Reference | null>): ProjectionRow[] {
  return NUTRIENT_KEYS.map((k) => projectRow(k, recorded[k], candidate ? candidate[k] : undefined, reference[k]));
}
