/**
 * 식약처 조리식품 레시피 DB(COOKRCP01) 행 → 한 끼 후보. 고르는 기준은 config/meal-candidates.json
 * 공식 명세에서 "1인분"이라고 적힌 것은 중량(INFO_WGT)뿐이고, 열량·나트륨 등은 몇 인분 값인지 적혀 있지 않다(2026-12-31 확인).
 */
import type { MealItem, NutritionValues } from "./types";

export type RecipeRow = Record<string, string>;

interface SlotRule {
  type: string;
  minProteinG: number;
  minKcal: number;
  maxKcal: number;
  minSodiumMg: number;
}

export interface RecipeRules {
  maxMacroGap: number;
  maxIngredients: number;
  excludeWays: string[];
  main: SlotRule;
  side: SlotRule;
}

const number = (x: string | undefined) => (x === undefined || x.trim() === "" || !Number.isFinite(Number(x)) ? null : Number(x));

/** 표기 열량과 탄·단·지로 계산한 열량이 maxGap 비율 안에서 맞는지 */
export function macrosMatch(v: Pick<NutritionValues, "energyKcal" | "carbG" | "proteinG" | "fatG">, maxGap: number) {
  if (!v.energyKcal || v.carbG === null || v.proteinG === null || v.fatG === null) return false;
  return Math.abs(4 * v.carbG + 4 * v.proteinG + 9 * v.fatG - v.energyKcal) / v.energyKcal <= maxGap;
}

const cleanIngredients = (x: string) =>
  x
    .replace(/<br\s*\/?>/gi, "\n")
    .split("\n")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" / ");

/** 단계 앞 번호와, 원본 문장 끝에 붙은 사진 표시 글자(a·b·c)를 뗀다 */
const cleanStep = (x: string) =>
  x
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\d+\.\s*/, "")
    .replace(/([.다])\s*[a-z]$/, "$1");

export function recipeItem(row: RecipeRow, rules: RecipeRules): MealItem | null {
  const slot = (["main", "side"] as const).find((s) => rules[s].type === row.RCP_PAT2);
  if (!slot || rules.excludeWays.includes(row.RCP_WAY2)) return null;
  const rule = rules[slot];
  const parts = row.RCP_PARTS_DTLS ?? "";
  if (parts.split(/[,\n]/).filter((s) => s.trim()).length > rules.maxIngredients) return null;
  const values: NutritionValues = {
    energyKcal: number(row.INFO_ENG),
    carbG: number(row.INFO_CAR),
    proteinG: number(row.INFO_PRO),
    fatG: number(row.INFO_FAT),
    sodiumMg: number(row.INFO_NA),
    // 레시피 DB에 없는 항목
    sugarG: null,
    cholesterolMg: null,
    satFatG: null,
    transFatG: null,
    fiberG: null,
  };
  if (!macrosMatch(values, rules.maxMacroGap)) return null;
  if (values.energyKcal! < rule.minKcal || values.energyKcal! > rule.maxKcal || values.proteinG! < rule.minProteinG) return null;
  if (values.sodiumMg === null || values.sodiumMg < rule.minSodiumMg) return null;
  // 재료에 "[2인분]"처럼 적힌 것. 1인분은 표시할 필요가 없다
  const servings = parts.match(/([2-9]|[1-9]\d)\s*인\s*분/)?.[0].replace(/\s/g, "") ?? null;
  const steps = Array.from({ length: 20 }, (_, i) => row[`MANUAL${String(i + 1).padStart(2, "0")}`] ?? "").map(cleanStep).filter(Boolean);
  return { id: `recipe:${row.RCP_SEQ}`, name: row.RCP_NM.trim(), slot, bowl: false, styles: ["cook"], values, db: null, portion: servings ? { kind: "recipe", servings } : null, amount: null, productId: null, series: null, recipe: { way: row.RCP_WAY2, ingredients: cleanIngredients(parts), steps } };
}
