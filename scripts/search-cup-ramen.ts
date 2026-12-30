/**
 * 컵라면 제품명을 식약처 식품영양성분DB에서 검색해 캐시(data/food/private/cache)에 저장한다.
 * 브랜드 이름 검색은 결과가 100개를 넘어 컵 제품이 빠질 수 있어, 컵 이름으로 따로 찾는다.
 * 이미 캐시가 있는 검색어는 다시 부르지 않는다. 사용: npx tsx scripts/search-cup-ramen.ts [--all] 검색어1 검색어2 ... (--all: 면류 말고 모든 분류를 보여 줌, 한 끼 후보 찾기용)
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { searchFoods, type FoodItem } from "../src/lib/food/nutrition";

const root = path.resolve(__dirname, "..");
loadEnvConfig(root, false, { info: () => {}, error: console.error });
const CACHE = path.join(root, "data/food/private/cache");

async function main() {
  const key = process.env.TOUR_API_KEY;
  if (!key) throw new Error("TOUR_API_KEY가 .env.local에 없습니다.");
  await mkdir(CACHE, { recursive: true });
  let calls = 0;
  const all = process.argv.includes("--all");
  for (const q of process.argv.slice(2).filter((x) => x !== "--all")) {
    const file = path.join(CACHE, createHash("sha1").update(q).digest("hex").slice(0, 16) + ".json");
    let items: FoodItem[];
    try {
      items = (JSON.parse(await readFile(file, "utf8")) as { items: FoodItem[] }).items;
    } catch {
      items = await searchFoods(key, q);
      calls++;
      await writeFile(file, JSON.stringify({ q, fetchedAt: new Date().toISOString(), items }));
    }
    if (all) {
      console.log(`## ${q}: ${items.length}건`);
      for (const i of items) console.log(`${i.name} | ${i.maker} | ${i.category} | ${i.weightRaw} | ${i.basis}당 ${i.nutrients.energyKcal}kcal 단${i.nutrients.proteinG} 나${i.nutrients.sodiumMg} | ${i.updatedAt}`);
      continue;
    }
    const noodles = items.filter((i) => i.category === "면류");
    console.log(`${q}: ${noodles.length}건 ${noodles.map((i) => `${i.name}(${i.weightRaw ?? "?"})`).slice(0, 12).join(", ")}`);
  }
  console.log(`API 호출 ${calls}회`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
