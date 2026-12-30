/** 영양 DB 조회 캐시(data/food/private/cache) 읽기. 같은 식품코드가 여러 조회어 캐시에 있으면 항목이 더 많은(새 형식) 것을 쓴다 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { FoodItem } from "./nutrition";

export async function loadFoodCache(dir: string): Promise<Map<string, FoodItem>> {
  const byCode = new Map<string, FoodItem>();
  for (const f of await readdir(dir)) {
    const { items } = JSON.parse(await readFile(path.join(dir, f), "utf8")) as { items: FoodItem[] };
    for (const i of items) {
      const prev = byCode.get(i.foodCode);
      if (!prev || Object.keys(i.nutrients).length > Object.keys(prev.nutrients).length) byCode.set(i.foodCode, i);
    }
  }
  return byCode;
}
