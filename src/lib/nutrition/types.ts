/** 분석 대상 영양 항목. 값이 없으면 null(0으로 바꾸지 않는다) */
export const NUTRIENT_KEYS = ["energyKcal", "carbG", "proteinG", "fatG", "satFatG", "transFatG", "cholesterolMg", "sodiumMg", "sugarG", "fiberG"] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type Nutrients = Record<NutrientKey, number | null>;

export const NUTRIENT_LABEL: Record<NutrientKey, string> = {
  energyKcal: "열량",
  carbG: "탄수화물",
  proteinG: "단백질",
  fatG: "지방",
  satFatG: "포화지방",
  transFatG: "트랜스지방",
  cholesterolMg: "콜레스테롤",
  sodiumMg: "나트륨",
  sugarG: "당류",
  fiberG: "식이섬유",
};

export const NUTRIENT_UNIT: Record<NutrientKey, "kcal" | "g" | "mg"> = {
  energyKcal: "kcal",
  carbG: "g",
  proteinG: "g",
  fatG: "g",
  satFatG: "g",
  transFatG: "g",
  cholesterolMg: "mg",
  sodiumMg: "mg",
  sugarG: "g",
  fiberG: "g",
};

export const emptyNutrients = (): Nutrients => Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, null])) as Nutrients;
