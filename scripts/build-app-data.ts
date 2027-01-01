/**
 * 로컬에 모아 둔 스냅샷·연결표·조회 캐시 → 화면용 데이터 src/data/app-data.json. API를 호출하지 않는다.
 * 매주 새 데이터는 scripts/refresh-data.ts가 만든다. 이 스크립트는 연결(config)을 고친 뒤 바로 확인할 때 쓴다.
 * 사용: npm run build:app-data
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { loadFoodCache } from "../src/lib/food/cache";
import type { ConfirmedNutrition } from "../src/lib/food/confirm";
import type { WeeklySnapshot } from "../src/lib/genrank/snapshot";
import { recipeItem, type RecipeRow } from "../src/lib/plan/recipes";
import type { AppData, MealItem } from "../src/lib/plan/types";
import { buildAppData } from "../src/lib/refresh/build";
import { loadBuildConfig, readJson } from "../src/lib/refresh/config";
import { cacheLookup } from "../src/lib/refresh/lookup";
import type { RefreshLog } from "../src/lib/refresh/types";
import { validateAppData } from "../src/lib/refresh/validate";
import { withNews } from "../src/lib/refresh/week";

const root = path.resolve(__dirname, "..");
const read = <T>(p: string) => readJson<T>(root, p);

async function main() {
  const latest = await read<{ file: string }>("data/genrank/public/latest.json");
  const snap = await read<WeeklySnapshot>(path.join("data/genrank/public", latest.file));
  const prior = await read<AppData>("src/data/app-data.json");
  // 자동 갱신이 더 새 주를 받아 둔 뒤에 로컬의 예전 자료로 덮어쓰지 않는다
  if (snap.weekStart < prior.weekStart) throw new Error(`로컬 스냅샷(${snap.weekStart})이 지금 데이터(${prior.weekStart})보다 오래됐습니다. npm run collect:genrank로 새로 받으세요.`);
  const links = await read<{ products: Record<string, { status: string; nutrition: ConfirmedNutrition | null }> }>("data/food/links.json");
  const config = await loadBuildConfig(root);
  const recipes = new Map<string, MealItem>();
  for (const f of ["probe-1-1000.json", "probe-1001-1156.json"])
    for (const row of (await read<{ COOKRCP01: { row: RecipeRow[] } }>(path.join("data/food/private/recipe", f))).COOKRCP01.row) {
      const item = recipeItem(row, config.meal.recipeRules);
      if (item) recipes.set(item.id, item);
    }
  const foods = cacheLookup(await loadFoodCache(path.join(root, "data/food/private/cache")), links.products);
  const log = await read<RefreshLog>("data/refresh-log.json");
  const { data, current, previous, problem } = withNews(buildAppData({ snap, foods, recipes: [...recipes.values()], config, prior, log: console.log }), snap, config, log);
  if (problem) throw new Error(`저장하지 않습니다: ${problem}`);
  console.log(previous ? `${previous.weekStart} 주와 견줌` : "견줄 이전 주가 없어 달라진 점을 만들지 않음");
  const { errors } = validateAppData(data, prior);
  if (errors.length) throw new Error(`저장하지 않습니다:\n${errors.join("\n")}`);
  await writeFile(path.join(root, "src/data/app-data.json"), JSON.stringify(data) + "\n");
  await writeFile(path.join(root, "data/refresh-log.json"), JSON.stringify({ ...log, current, previous }, null, 1) + "\n");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
