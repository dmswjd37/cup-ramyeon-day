/**
 * 2025 한국인 영양소 섭취기준 (보건복지부·한국영양학회, 2025-12-31 배포) 국문 요약본 요약표에서 옮긴 값.
 * 원문: docs/2025+KDRI_국문요약본.pdf
 * - 에너지 필요추정량(kcal/일): 요약표 xii쪽 "에너지와 다량영양소"
 * - 에너지적정비율(탄수화물·단백질·지방·포화지방산·트랜스지방산), 콜레스테롤 권고: 요약표 xi쪽
 * - 단백질 권장섭취량(g/일): 요약표 xiii쪽
 * - 나트륨 만성질환위험감소섭취량(mg/일): 요약표 xix쪽 "다량무기질"
 * 12세 이상만 다룬다. 임신부·수유부 부가량은 1차 범위 밖.
 */
export type Sex = "male" | "female";
export const AGE_GROUPS = ["12-14", "15-18", "19-29", "30-49", "50-64", "65-74", "75+"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export const AGE_LABEL: Record<AgeGroup, string> = {
  "12-14": "12~14세",
  "15-18": "15~18세",
  "19-29": "19~29세",
  "30-49": "30~49세",
  "50-64": "50~64세",
  "65-74": "65~74세",
  "75+": "75세 이상",
};

type Row = { energyKcal: number; proteinG: number; sodiumMg: number };
const TABLE: Record<Sex, Record<AgeGroup, Row>> = {
  male: {
    "12-14": { energyKcal: 2500, proteinG: 60, sodiumMg: 2300 },
    "15-18": { energyKcal: 2700, proteinG: 65, sodiumMg: 2300 },
    "19-29": { energyKcal: 2600, proteinG: 65, sodiumMg: 2300 },
    "30-49": { energyKcal: 2500, proteinG: 65, sodiumMg: 2300 },
    "50-64": { energyKcal: 2200, proteinG: 60, sodiumMg: 2300 },
    "65-74": { energyKcal: 2000, proteinG: 60, sodiumMg: 1900 },
    "75+": { energyKcal: 1900, proteinG: 60, sodiumMg: 1800 },
  },
  female: {
    "12-14": { energyKcal: 2000, proteinG: 55, sodiumMg: 2300 },
    "15-18": { energyKcal: 2000, proteinG: 55, sodiumMg: 2300 },
    "19-29": { energyKcal: 2000, proteinG: 55, sodiumMg: 2300 },
    "30-49": { energyKcal: 1900, proteinG: 50, sodiumMg: 2300 },
    "50-64": { energyKcal: 1700, proteinG: 50, sodiumMg: 2300 },
    "65-74": { energyKcal: 1600, proteinG: 50, sodiumMg: 1900 },
    "75+": { energyKcal: 1500, proteinG: 50, sodiumMg: 1800 },
  },
};

export interface Range {
  min: number;
  max: number;
}

export interface DailyTargets {
  /** 에너지 필요추정량 */
  energyKcal: number;
  /** 에너지적정비율 50~65% → g (1g = 4kcal) */
  carbG: Range;
  /** 권장섭취량 */
  proteinG: number;
  /** 에너지적정비율 15~30% → g (1g = 9kcal) */
  fatG: Range;
  /** 포화지방산 7% 미만(19세 이상), 8% 미만(12~18세) → g 상한 */
  satFatGMax: number;
  /** 트랜스지방산 1% 미만 → g 상한 */
  transFatGMax: number;
  /** 콜레스테롤 300mg/일 미만 권고(19세 이상). 18세 이하는 요약표에 값 없음 → null */
  cholesterolMgMax: number | null;
  /** 만성질환위험감소섭취량: 이보다 많이 먹으면 줄이는 것이 좋은 양 */
  sodiumMgMax: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function dailyTargets(sex: Sex, age: AgeGroup): DailyTargets {
  const row = TABLE[sex][age];
  const adult = !["12-14", "15-18"].includes(age);
  const e = row.energyKcal;
  return {
    energyKcal: e,
    carbG: { min: Math.round((e * 0.5) / 4), max: Math.round((e * 0.65) / 4) },
    proteinG: row.proteinG,
    fatG: { min: Math.round((e * 0.15) / 9), max: Math.round((e * 0.3) / 9) },
    satFatGMax: r1((e * (adult ? 0.07 : 0.08)) / 9),
    transFatGMax: r1((e * 0.01) / 9),
    cholesterolMgMax: adult ? 300 : null,
    sodiumMgMax: row.sodiumMg,
  };
}

export const KDRI_SOURCE = "2025 한국인 영양소 섭취기준(보건복지부·한국영양학회) 요약표";

/** 하루 나트륨 기준이 같은 나이대를 묶은 목록. 나트륨 기준은 성별에 따라 다르지 않다 */
export function sodiumByAge(): { label: string; mg: number }[] {
  const groups = new Map<number, AgeGroup[]>();
  for (const age of AGE_GROUPS) {
    const mg = TABLE.female[age].sodiumMg;
    groups.set(mg, [...(groups.get(mg) ?? []), age]);
  }
  return [...groups].map(([mg, ages]) => {
    const [first, last] = [AGE_LABEL[ages[0]], AGE_LABEL[ages[ages.length - 1]]];
    return { mg, label: ages.length === 1 ? first : `${first.split("~")[0]}~${last.split("~")[1] ?? last}` };
  });
}
