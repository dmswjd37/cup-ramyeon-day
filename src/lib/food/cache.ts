/** 영양 DB 조회 캐시(data/food/private/cache) 읽기. 같은 식품코드가 여러 조회어 캐시에 있으면 항목이 더 많은(새 형식) 것을 쓴다.
 * 예전 형식 캐시에는 나중에 추가한 항목이 아예 없다. 0이나 undefined가 아니라 null(정보 없음)로 채운다. */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { NUTRIENT_FIELDS, type FoodItem, type NutrientKey } from "./nutrition";

export const withAllNutrients = (n: Partial<FoodItem["nutrients"]>) =>
  Object.fromEntries((Object.keys(NUTRIENT_FIELDS) as NutrientKey[]).map((k) => [k, n[k] ?? null])) as FoodItem["nutrients"];

export async function loadFoodCache(dir: string): Promise<Map<string, FoodItem>> {
  const byCode = new Map<string, FoodItem>();
  for (const f of await readdir(dir)) {
    const { items } = JSON.parse(await readFile(path.join(dir, f), "utf8")) as { items: FoodItem[] };
    for (const i of items) {
      const prev = byCode.get(i.foodCode);
      if (!prev || Object.keys(i.nutrients).length > Object.keys(prev.nutrients).length) byCode.set(i.foodCode, i);
    }
  }
  for (const [code, i] of byCode) byCode.set(code, { ...i, nutrients: withAllNutrients(i.nutrients) });
  return byCode;
}
