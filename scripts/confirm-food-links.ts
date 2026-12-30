/**
 * 자동 연결표(data/food/links.auto.json)의 "이름 같음" 제품에 확정 규칙(src/lib/food/confirm.ts)을 적용해
 * 화면용 연결표 data/food/links.json 을 만든다. API를 호출하지 않는다(조회 캐시만 읽음).
 * 사용: npm run confirm:food-links
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { confirmNutrition, type ConfirmedNutrition } from "../src/lib/food/confirm";
import type { FoodItem } from "../src/lib/food/nutrition";
import { loadFoodCache } from "../src/lib/food/cache";

const root = path.resolve(__dirname, "..");

async function main() {
  const cacheDir = path.join(root, "data/food/private/cache");
  const byCode = await loadFoodCache(cacheDir);

  const auto = JSON.parse(await readFile(path.join(root, "data/food/links.auto.json"), "utf8")) as {
    summary: { weekStart: string };
    rows: { id: string; name: string; status: string; reason?: string; items?: { foodCode: string }[] }[];
  };
  const products: Record<string, { name: string; nutrition: ConfirmedNutrition | null; status: string; reason?: string }> = {};
  const rules: Record<string, number> = {};
  for (const r of auto.rows) {
    let nutrition: ConfirmedNutrition | null = null;
    let status = r.status === "exact" ? "confirmed" : r.status === "candidates" ? "unconfirmed" : r.status;
    if (r.status === "exact") {
      const items = (r.items ?? []).map((i) => byCode.get(i.foodCode)).filter((i): i is FoodItem => Boolean(i));
      nutrition = confirmNutrition(r.name, items);
      if (!nutrition) status = "unconfirmed";
      else rules[nutrition.rule] = (rules[nutrition.rule] ?? 0) + 1;
    }
    products[r.id] = { name: r.name, status, nutrition, ...(r.reason ? { reason: r.reason } : {}) };
  }
  const count = (s: string) => Object.values(products).filter((p) => p.status === s).length;
  const summary = { weekStart: auto.summary.weekStart, total: auto.rows.length, confirmed: count("confirmed"), unconfirmed: count("unconfirmed"), none: count("none"), notProduct: count("not-product"), productLine: count("product-line"), error: count("error"), rules };
  await writeFile(
    path.join(root, "data/food/links.json"),
    JSON.stringify(
      {
        $comment: "confirmed = 이름이 같은 영양 DB 항목에 확정 규칙(사용자 승인 2026-12-30) 적용. unconfirmed = 비슷한 이름만 있음(영양 정보 표시 안 함). none = 이름 조회로 못 찾음(DB에 없다는 뜻 아님). 영양값은 100g당, 항목 번호 매핑은 추정(docs/02-public-data.md).",
        source: "식품의약품안전처 식품영양성분DB정보 (공공데이터포털 15127578)",
        generatedAt: new Date().toISOString(),
        summary,
        products,
      },
      null,
      1,
    ) + "\n",
  );
  console.log(JSON.stringify(summary));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
