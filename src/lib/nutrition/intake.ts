/**
 * 기록된 음식의 영양 합산. 기록되지 않은 끼니를 0으로 보지 않는다(기록이 없으면 합계도 null).
 * 값이 없는 기록은 더하지 않고 missing에 이름을 남긴다 → 합계는 "기록된 것 중 값이 있는 만큼".
 */
import { NUTRIENT_KEYS, emptyNutrients, type NutrientKey, type Nutrients } from "./types";

export interface Record_ {
  id: string;
  name: string;
  values: Nutrients;
}

export interface IntakeTotal {
  total: Nutrients;
  missing: Record<NutrientKey, string[]>;
  recordCount: number;
}

export function sumRecords(records: Record_[]): IntakeTotal {
  const total = emptyNutrients();
  const missing = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, [] as string[]])) as Record<NutrientKey, string[]>;
  for (const r of records)
    for (const k of NUTRIENT_KEYS) {
      const x = r.values[k];
      if (x === null) missing[k].push(r.name);
      else total[k] = (total[k] ?? 0) + x;
    }
  return { total, missing, recordCount: records.length };
}
