/**
 * 공개 스냅샷 + 영양 연결표 → 화면용 데이터 src/data/app-data.json.
 * 화면에 쓰는 제품(컵라면·한 끼 후보)과 그 질문만 넣는다. 답변 원문은 넣지 않는다. API를 호출하지 않는다(영양 조회 캐시만 읽음).
 * 사용: npm run build:app-data
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadFoodCache, withAllNutrients } from "../src/lib/food/cache";
import { normalizeName } from "../src/lib/food/match";
import { confirmNutrition, type ConfirmedNutrition } from "../src/lib/food/confirm";
import { cupSizeOf, isMultiServing, packageAmount, parseAmount, perPackage } from "../src/lib/food/portion";
import type { WeeklySnapshot } from "../src/lib/genrank/snapshot";
import { lowCalorieFinding, sizePairs } from "../src/lib/plan/discovery";
import { displayName } from "../src/lib/plan/recommend";
import { recipeItem, type RecipeRow, type RecipeRules } from "../src/lib/plan/recipes";
import type { AppData, AppProduct, MealItem, MealSlot, MealStyle } from "../src/lib/plan/types";

const root = path.resolve(__dirname, "..");
const read = async <T>(p: string) => JSON.parse(await readFile(path.join(root, p), "utf8")) as T;

async function main() {
  const latest = await read<{ file: string }>("data/genrank/public/latest.json");
  const snap = await read<WeeklySnapshot>(path.join("data/genrank/public", latest.file));
  const links = await read<{ products: Record<string, { name: string; status: string; nutrition: ConfirmedNutrition | null }> }>("data/food/links.json");
  const insight = await read<{ weekStart: string; questions: string[]; answersRead: number; nextMealAnswers: number }>("config/ai-insight.json");
  const cacheDir = path.join(root, "data/food/private/cache");
  const byCode = await loadFoodCache(cacheDir);

  const toNutrition = (c: ConfirmedNutrition): AppProduct["nutrition"] => {
    const item = byCode.get(c.foodCode);
    const basis = parseAmount(c.basis);
    // 100g·100mL 기준이 아닌 항목(예: 181g)은 환산이 달라지므로 쓰지 않는다
    if (basis?.value !== 100) return null;
    const unit = basis.unit;
    // 같은 식품코드의 캐시(scripts/refresh-nutrition.ts로 다시 받은 값이 우선)를 쓴다. 연결표(links.json)는 예전 형식이라 항목이 빠져 있을 수 있다
    const per100 = withAllNutrients(item?.nutrients ?? c.nutrients);
    const amount = packageAmount(c.packageWeightRaw ?? item?.weightRaw, unit, item?.category ?? null);
    return {
      foodCode: c.foodCode,
      dbName: c.dbName,
      maker: c.maker,
      category: item?.category ?? null,
      per100,
      unit,
      packageAmount: amount,
      perPackage: amount ? perPackage(per100, amount) : null,
      updatedAt: item?.updatedAt ?? c.updatedAt,
      rule: c.rule,
    };
  };

  // 도시락(사서 먹는 것)은 한 끼로 파는 포장이라 보지 않는다. 같은 시리즈도 DB에 "1식"과 "210g"이 섞여 있다
  const portionOf = (n: NonNullable<AppProduct["nutrition"]>, slot: MealSlot, styles: MealStyle[]): MealItem["portion"] => {
    const ref = byCode.get(n.foodCode)?.servingRef;
    return ref && !(slot === "main" && styles.includes("buy")) && isMultiServing(n.packageAmount!, ref) ? { kind: "package", servingRef: ref } : null;
  };

  const products: Record<string, AppProduct> = {};
  for (const q of snap.questions)
    for (const p of q.products) {
      if (p.answersLatest === 0) continue;
      const link = links.products[p.id];
      if (!link || link.status === "not-product") continue;
      const prod = (products[p.id] ??= { id: p.id, name: p.name, genrank: [{ name: p.name, slug: p.slug }], mentions: [], nutrition: null, linkStatus: link.status });
      prod.mentions.push({ slug: q.slug, answers: p.answersLatest, bestRank: p.bestRankLatest });
      if (link.status === "confirmed" && link.nutrition && !prod.nutrition) prod.nutrition = toNutrition(link.nutrition);
    }

  // 1단계 "먹은 컵라면": config/cup-ramen.json(GenRank 추천 라면 ↔ DB 컵 제품). 이번 주 추천이 없거나 DB에 없으면 뺀다
  const cupConfig = await read<{ cups: { label: string; db: string; genrank: string[] }[] }>("config/cup-ramen.json");
  const byName = new Map<string, AppProduct[]>();
  for (const p of Object.values(products)) byName.set(p.name, [...(byName.get(p.name) ?? []), p]);
  const allItems = [...byCode.values()];
  const cups: AppProduct[] = [];
  const resting: AppProduct[] = [];
  // 이번 주 답변 수가 0이어도 GenRank 응답에 있던 이름은 slug를 알 수 있다
  const entityByName = new Map(snap.questions.flatMap((q) => q.products.map((p) => [p.name, { name: p.name, slug: p.slug }] as const)));
  const skipped: string[] = [];
  for (const c of cupConfig.cups) {
    const sources = c.genrank.flatMap((n) => byName.get(n) ?? []);
    const best = new Map<string, AppProduct["mentions"][number]>();
    for (const m of sources.flatMap((s) => s.mentions)) {
      const prev = best.get(m.slug);
      if (!prev || m.answers > prev.answers || (m.answers === prev.answers && (m.bestRank ?? 999) < (prev.bestRank ?? 999))) best.set(m.slug, m);
    }
    const confirmed = confirmNutrition(c.db, allItems.filter((i) => i.name === c.db && i.category === "면류"));
    const nutrition = confirmed ? toNutrition(confirmed) : null;
    if (!best.size || !nutrition?.perPackage?.sodiumMg) {
      skipped.push(`${c.label}(${!best.size ? "이번 주 추천 없음" : "DB 값 없음"})`);
      if (!best.size && nutrition?.perPackage?.sodiumMg) {
        const id = `cup:${nutrition.foodCode}`;
        const names = c.genrank.flatMap((n) => entityByName.get(n) ?? []);
        resting.push((products[id] = { id, name: c.label, genrank: names, mentions: [], nutrition, linkStatus: "confirmed", cupSize: cupSizeOf(nutrition.packageAmount!) }));
      }
      continue;
    }
    const id = `cup:${nutrition.foodCode}`;
    const genrank = [...new Map(sources.flatMap((s) => s.genrank).map((g) => [g.slug, g])).values()];
    const cup: AppProduct = { id, name: c.label, genrank, mentions: [...best.values()], nutrition, linkStatus: "confirmed", cupSize: cupSizeOf(nutrition.packageAmount!) };
    products[id] = cup;
    cups.push(cup);
  }
  if (skipped.length) console.log(`컵라면 제외: ${skipped.join(", ")}`);
  const top = (x: AppProduct) => Math.max(...x.mentions.map((m) => m.answers));
  const ramen = cups.sort((a, b) => top(b) - top(a) || a.name.localeCompare(b.name, "ko")).map((p) => p.id);

  // 한 끼 고르기 후보: 이번 주 GenRank 추천 제품 + 식약처 레시피(config/meal-candidates.json)
  const mealConfig = await read<{
    products: { name: string; slot: MealSlot; bowl?: boolean; styles: MealStyle[] }[];
    linked: { groups: { genrank: string; slot: MealSlot; bowl?: boolean; styles: MealStyle[]; exact?: boolean; items: { name: string; db: string }[] }[] };
    recipeRules: RecipeRules;
  }>("config/meal-candidates.json");
  const mealItems: MealItem[] = [];
  for (const c of mealConfig.products) {
    const p = byName.get(c.name)?.find((x) => x.nutrition?.perPackage);
    const v = p?.nutrition?.perPackage;
    if (!p || !v || v.energyKcal === null || v.proteinG === null || v.sodiumMg === null) {
      console.log(`한 끼 후보 제외: ${c.name}(${p ? "영양값 부족" : "이번 주 추천 또는 1개 영양값 없음"})`);
      continue;
    }
    mealItems.push({ id: p.id, name: p.name, slot: c.slot, bowl: c.bowl ?? false, styles: c.styles, values: v, db: { name: p.nutrition!.dbName, updatedAt: p.nutrition!.updatedAt }, portion: portionOf(p.nutrition!, c.slot, c.styles), amount: `${p.nutrition!.packageAmount}${p.nutrition!.unit}`, productId: p.id, series: null, recipe: null });
  }
  const byDbName = new Map<string, typeof allItems>();
  for (const i of allItems) byDbName.set(normalizeName(i.name), [...(byDbName.get(normalizeName(i.name)) ?? []), i]);
  for (const g of mealConfig.linked.groups) {
    const p = byName.get(g.genrank)?.[0];
    if (!p) {
      console.log(`한 끼 후보 제외: ${g.genrank} ${g.items.length}개(이번 주 추천 없음)`);
      continue;
    }
    for (const i of g.items) {
      const confirmed = confirmNutrition(g.genrank, byDbName.get(normalizeName(i.db)) ?? []);
      const n = confirmed && toNutrition(confirmed);
      const v = n?.perPackage;
      if (!n || !v || v.energyKcal === null || v.proteinG === null || v.sodiumMg === null || n.packageAmount! > 600) {
        console.log(`한 끼 후보 제외: ${i.name}(DB 값 없음 또는 큰 포장)`);
        continue;
      }
      if (mealItems.some((m) => m.id === `food:${n.foodCode}`)) throw new Error(`한 끼 후보 중복: ${i.name}`);
      mealItems.push({ id: `food:${n.foodCode}`, name: i.name, slot: g.slot, bowl: g.bowl ?? false, styles: g.styles, values: v, db: { name: n.dbName, updatedAt: n.updatedAt }, portion: portionOf(n, g.slot, g.styles), amount: `${n.packageAmount}${n.unit}`, productId: p.id, series: g.exact ? null : displayName(p.name), recipe: null });
    }
  }
  const recipeDir = "data/food/private/recipe";
  const recipes = new Map<string, MealItem>();
  for (const f of ["probe-1-1000.json", "probe-1001-1156.json"])
    for (const row of (await read<{ COOKRCP01: { row: RecipeRow[] } }>(path.join(recipeDir, f))).COOKRCP01.row) {
      const item = recipeItem(row, mealConfig.recipeRules);
      if (item) recipes.set(item.id, item);
    }
  mealItems.push(...recipes.values());

  // AI 답변을 읽고 센 값은 센 주에만 쓴다
  const counted = insight.weekStart === snap.weekStart;
  const answersOf = new Map(snap.questions.map((q) => [q.slug, q.answersLatest]));
  if (!counted) console.log(`AI 답변 숫자 제외: ${insight.weekStart} 주에 센 값(이번 주는 다시 세야 함)`);
  else if (insight.questions.reduce((n, s) => n + (answersOf.get(s) ?? 0), 0) !== insight.answersRead) throw new Error("config/ai-insight.json: 읽은 답변 수가 수집한 답변 수와 다름");

  // 저칼로리 질문: 추천된 이름과 그중 컵 제품으로 이은 수. 사실 자체는 화면에서 계산한다(src/lib/plan/discovery.ts)
  const { lowCalorieQuestion } = await read<{ lowCalorieQuestion: string }>("config/discovery.json");
  const lowNames = snap.questions.find((q) => q.slug === lowCalorieQuestion)?.products.filter((p) => p.answersLatest > 0 && products[p.id]) ?? [];
  const cupSlugs = new Set(cups.flatMap((c) => c.genrank.map((g) => g.slug)));
  const lowCalorie = lowNames.length ? { slug: lowCalorieQuestion, names: lowNames.length, linkedNames: lowNames.filter((p) => cupSlugs.has(p.slug)).length } : null;

  // 화면에 쓰는 것만 남긴다
  const usedIds = new Set([...ramen, ...resting.map((p) => p.id), ...mealItems.flatMap((i) => i.productId ?? [])]);
  const usedProducts = Object.fromEntries(Object.entries(products).filter(([id]) => usedIds.has(id)));
  const usedSlugs = new Set([...Object.values(usedProducts).flatMap((p) => p.mentions.map((m) => m.slug)), ...(counted ? insight.questions : [])]);

  // 브랜드: 이 서비스가 쓰는 질문에서 그 브랜드 이름이 나온 답변 수
  const { brands: brandNames } = await read<{ brands: string[] }>("config/brands.json");
  const brands = brandNames.flatMap((name) => {
    const entity = entityByName.get(name);
    if (!entity) {
      console.log(`브랜드 제외: ${name}(GenRank 응답에 없음)`);
      return [];
    }
    const mentions = snap.questions.filter((q) => usedSlugs.has(q.slug)).flatMap((q) => q.products.filter((p) => p.slug === entity.slug && p.answersLatest > 0).map((p) => ({ slug: q.slug, answers: p.answersLatest, bestRank: p.bestRankLatest })));
    return [{ ...entity, mentions }];
  });

  const data: AppData = {
    weekStart: snap.weekStart,
    collectedAt: snap.collectedAt,
    questions: Object.fromEntries(snap.questions.filter((q) => usedSlugs.has(q.slug)).map((q) => [q.slug, { text: q.text, answers: q.answersLatest, categories: q.categories ?? [] }])),
    insight: counted ? { questions: insight.questions, answers: insight.answersRead, nextMealAnswers: insight.nextMealAnswers } : null,
    lowCalorie,
    ramen,
    resting: resting.map((p) => p.id),
    brands,
    products: usedProducts,
    meal: { items: mealItems },
  };
  await writeFile(path.join(root, "src/data/app-data.json"), JSON.stringify(data) + "\n");
  const low = lowCalorieFinding(data);
  console.log(`찾은 사실: 같은 이름의 큰컵·작은컵 ${sizePairs(data).length}쌍, 저칼로리 질문 컵 ${low?.cups.length ?? 0}개 중 나트륨이 많은 쪽 ${low?.reversed.length ?? 0}개`);
  console.log(`한 끼 후보: 제품 ${mealItems.length - recipes.size}개, 레시피 ${recipes.size}개`);
  console.log(`라면 ${ramen.length}개, 제품 ${usedIds.size}개(이번 주 추천 ${Object.keys(products).length}개 중), 질문 ${usedSlugs.size}개, 주 ${data.weekStart}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
