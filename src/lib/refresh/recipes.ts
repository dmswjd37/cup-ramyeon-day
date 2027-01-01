/** 식품안전나라 조리식품 레시피 DB(COOKRCP01). 한 번에 1,000건까지 준다. 키가 주소에 들어가므로 주소를 로그에 남기지 않는다 */
import { z } from "zod";
import { recipeItem, type RecipeRow, type RecipeRules } from "../plan/recipes";
import type { MealItem } from "../plan/types";

const PAGE = 1000;
const responseSchema = z.object({
  COOKRCP01: z.object({
    total_count: z.string(),
    RESULT: z.object({ CODE: z.string() }),
    row: z.array(z.record(z.string(), z.string())).min(1),
  }),
});

export async function fetchRecipes(key: string, rules: RecipeRules, fetchImpl: typeof fetch): Promise<MealItem[]> {
  const rows: RecipeRow[] = [];
  let total = 1;
  for (let start = 1; start <= total; start += PAGE) {
    const res = await fetchImpl(`http://openapi.foodsafetykorea.go.kr/api/${encodeURIComponent(key)}/COOKRCP01/json/${start}/${start + PAGE - 1}`);
    if (!res.ok) throw new Error(`레시피 DB 요청 실패(${res.status})`);
    const parsed = responseSchema.safeParse(await res.json().catch(() => null));
    if (!parsed.success || parsed.data.COOKRCP01.RESULT.CODE !== "INFO-000") throw new Error("레시피 DB 응답 형식이 예상과 다릅니다.");
    rows.push(...parsed.data.COOKRCP01.row);
    total = Number(parsed.data.COOKRCP01.total_count);
    if (!Number.isFinite(total)) throw new Error("레시피 DB 전체 건수를 알 수 없습니다.");
  }
  if (rows.length < total) throw new Error(`레시피 ${total}건 중 ${rows.length}건만 받았습니다.`);
  return [...new Map(rows.flatMap((r) => recipeItem(r, rules) ?? []).map((i) => [i.id, i])).values()];
}

export function compareRecipes(before: MealItem[], after: MealItem[]) {
  const old = new Map(before.map((i) => [i.id, JSON.stringify(i)]));
  const now = new Set(after.map((i) => i.id));
  return {
    added: after.filter((i) => !old.has(i.id)).length,
    changed: after.filter((i) => old.has(i.id) && old.get(i.id) !== JSON.stringify(i)).length,
    removed: before.filter((i) => !now.has(i.id)).length,
  };
}
