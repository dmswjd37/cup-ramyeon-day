/**
 * GenRank 스냅샷 + 확인된 영양값 → 화면용 데이터(app-data.json). 파일이나 API를 읽지 않는다.
 * 손으로 만들 때(scripts/build-app-data.ts)와 자동 갱신(run.ts)이 같은 함수를 쓰고, 영양값을 어디서 찾는지(FoodLookup)만 다르다.
 */
import type { WeeklySnapshot } from "../genrank/snapshot";
import { cupSizeOf } from "../food/portion";
import { displayName } from "../plan/recommend";
import type { RecipeRules } from "../plan/recipes";
import { findFresh } from "./fresh";
import type { AppData, AppProduct, MealItem, MealSlot, MealStyle, ProductNutrition } from "../plan/types";

export interface CupConfig {
  label: string;
  db: string;
  genrank: string[];
}

export interface MealConfig {
  products: { name: string; slot: MealSlot; bowl?: boolean; styles: MealStyle[] }[];
  linked: { groups: { genrank: string; slot: MealSlot; bowl?: boolean; styles: MealStyle[]; exact?: boolean; items: { name: string; db: string }[] }[] };
  recipeRules: RecipeRules;
}

export interface BuildConfig {
  cups: CupConfig[];
  meal: MealConfig;
  brands: string[];
  lowCalorieQuestion: string;
  insight: { weekStart: string; questions: string[]; answersRead: number; nextMealAnswers: number };
}

export type MenuNutrition = Pick<ProductNutrition, "foodCode" | "dbName" | "updatedAt" | "packageAmount" | "unit" | "perPackage">;

/** 사람이 고른 연결(config)의 영양값 찾기. 못 찾으면 null */
export interface FoodLookup {
  link(p: { id: string; name: string }): { status: string; nutrition: ProductNutrition | null } | null;
  /** recommended: 이번 주에 추천됐는지. 추천되지 않은 컵 때문에 새로 조회하지는 않는다 */
  cup(c: CupConfig, recommended: boolean): ProductNutrition | null;
  menu(genrank: string, i: { name: string; db: string }): MenuNutrition | null;
  portion(itemId: string, n: MenuNutrition, slot: MealSlot, styles: MealStyle[]): MealItem["portion"];
}

export interface BuildInput {
  snap: WeeklySnapshot;
  foods: FoodLookup;
  recipes: MealItem[];
  config: BuildConfig;
  /** 직전에 공개한 데이터. 이번 주에 추천되지 않은 컵과 브랜드의 이름·주소를 이어받는다 */
  prior: AppData | null;
  log?: (message: string) => void;
}

export function buildAppData({ snap, foods, recipes, config, prior, log = () => {} }: BuildInput): AppData {
  const products: Record<string, AppProduct> = {};
  for (const q of snap.questions)
    for (const p of q.products) {
      if (p.answersLatest === 0) continue;
      const link = foods.link(p);
      if (!link || link.status === "not-product") continue;
      const prod = (products[p.id] ??= { id: p.id, name: p.name, genrank: [{ name: p.name, slug: p.slug }], mentions: [], nutrition: null, linkStatus: link.status });
      prod.mentions.push({ slug: q.slug, answers: p.answersLatest, bestRank: p.bestRankLatest, entity: { name: p.name, slug: p.slug } });
      if (link.status === "confirmed" && link.nutrition && !prod.nutrition) prod.nutrition = link.nutrition;
    }

  // 1단계 "먹은 컵라면": config/cup-ramen.json(GenRank 추천 라면 ↔ DB 컵 제품). 이번 주 추천이 없거나 DB에 없으면 뺀다
  const byName = new Map<string, AppProduct[]>();
  for (const p of Object.values(products)) byName.set(p.name, [...(byName.get(p.name) ?? []), p]);
  const cups: AppProduct[] = [];
  const resting: AppProduct[] = [];
  // 이번 주 답변 수가 0이어도 GenRank 응답에 있던 이름은 slug를 알 수 있다
  const entityByName = new Map(snap.questions.flatMap((q) => q.products.map((p) => [p.name, { name: p.name, slug: p.slug }] as const)));
  const skipped: string[] = [];
  for (const c of config.cups) {
    const sources = c.genrank.flatMap((n) => byName.get(n) ?? []);
    const best = new Map<string, AppProduct["mentions"][number]>();
    for (const m of sources.flatMap((s) => s.mentions)) {
      const prev = best.get(m.slug);
      if (!prev || m.answers > prev.answers || (m.answers === prev.answers && (m.bestRank ?? 999) < (prev.bestRank ?? 999))) best.set(m.slug, m);
    }
    const nutrition = foods.cup(c, best.size > 0);
    if (!best.size || !nutrition?.perPackage?.sodiumMg) {
      skipped.push(`${c.label}(${!best.size ? "이번 주 추천 없음" : "DB 값 없음"})`);
      if (!best.size && nutrition?.perPackage?.sodiumMg) {
        const id = `cup:${nutrition.foodCode}`;
        // 마지막으로 추천된 주와 그때의 GenRank 이름은 직전 데이터에서 이어받는다
        const before = prior && Object.values(prior.products).find((p) => p.cupSize && p.name === c.label);
        const names = c.genrank.flatMap((n) => entityByName.get(n) ?? []);
        const lastRecommended = before && prior.ramen.includes(before.id) && prior.weekStart < snap.weekStart ? prior.weekStart : before?.lastRecommended;
        resting.push((products[id] = { id, name: c.label, genrank: names.length ? names : (before?.genrank ?? []), mentions: [], nutrition, linkStatus: "confirmed", cupSize: cupSizeOf(nutrition.packageAmount!), ...(lastRecommended ? { lastRecommended } : {}) }));
      }
      continue;
    }
    const id = `cup:${nutrition.foodCode}`;
    const genrank = [...new Map(sources.flatMap((s) => s.genrank).map((g) => [g.slug, g])).values()];
    const cup: AppProduct = { id, name: c.label, genrank, mentions: [...best.values()], nutrition, linkStatus: "confirmed", cupSize: cupSizeOf(nutrition.packageAmount!) };
    products[id] = cup;
    cups.push(cup);
  }
  if (skipped.length) log(`컵라면 제외: ${skipped.join(", ")}`);
  const top = (x: AppProduct) => Math.max(...x.mentions.map((m) => m.answers));
  const ramen = cups.sort((a, b) => top(b) - top(a) || a.name.localeCompare(b.name, "ko")).map((p) => p.id);

  // 한 끼 고르기 후보: 이번 주 GenRank 추천 제품 + 식약처 레시피(config/meal-candidates.json)
  const mealItems: MealItem[] = [];
  for (const c of config.meal.products) {
    const p = byName.get(c.name)?.find((x) => x.nutrition?.perPackage);
    const v = p?.nutrition?.perPackage;
    if (!p || !v || v.energyKcal === null || v.proteinG === null || v.sodiumMg === null) {
      log(`한 끼 후보 제외: ${c.name}(${p ? "영양값 부족" : "이번 주 추천 또는 1개 영양값 없음"})`);
      continue;
    }
    mealItems.push({ id: p.id, name: p.name, slot: c.slot, bowl: c.bowl ?? false, styles: c.styles, values: v, db: { name: p.nutrition!.dbName, updatedAt: p.nutrition!.updatedAt }, portion: foods.portion(p.id, p.nutrition!, c.slot, c.styles), amount: `${p.nutrition!.packageAmount}${p.nutrition!.unit}`, productId: p.id, series: null, recipe: null });
  }
  for (const g of config.meal.linked.groups) {
    const p = byName.get(g.genrank)?.[0];
    if (!p) {
      log(`한 끼 후보 제외: ${g.genrank} ${g.items.length}개(이번 주 추천 없음)`);
      continue;
    }
    for (const i of g.items) {
      const n = foods.menu(g.genrank, i);
      const v = n?.perPackage;
      if (!n || !v || v.energyKcal === null || v.proteinG === null || v.sodiumMg === null || n.packageAmount! > 600) {
        log(`한 끼 후보 제외: ${i.name}(DB 값 없음 또는 큰 포장)`);
        continue;
      }
      if (mealItems.some((m) => m.id === `food:${n.foodCode}`)) throw new Error(`한 끼 후보 중복: ${i.name}`);
      mealItems.push({ id: `food:${n.foodCode}`, name: i.name, slot: g.slot, bowl: g.bowl ?? false, styles: g.styles, values: v, db: { name: n.dbName, updatedAt: n.updatedAt }, portion: foods.portion(`food:${n.foodCode}`, n, g.slot, g.styles), amount: `${n.packageAmount}${n.unit}`, productId: p.id, series: g.exact ? null : displayName(p.name), recipe: null });
    }
  }
  mealItems.push(...recipes);

  // AI 답변을 읽고 센 값은 센 주에만 쓴다
  const { insight } = config;
  const counted = insight.weekStart === snap.weekStart;
  const answersOf = new Map(snap.questions.map((q) => [q.slug, q.answersLatest]));
  if (!counted) log(`AI 답변 숫자 제외: ${insight.weekStart} 주에 센 값(이번 주는 다시 세야 함)`);
  else if (insight.questions.reduce((n, s) => n + (answersOf.get(s) ?? 0), 0) !== insight.answersRead) throw new Error("config/ai-insight.json: 읽은 답변 수가 수집한 답변 수와 다름");

  // 저칼로리 질문: 추천된 이름과 그중 컵 제품으로 이은 수. 사실 자체는 화면에서 계산한다(src/lib/plan/discovery.ts)
  const { lowCalorieQuestion } = config;
  const lowNames = snap.questions.find((q) => q.slug === lowCalorieQuestion)?.products.filter((p) => p.answersLatest > 0 && products[p.id]) ?? [];
  const cupSlugs = new Set(cups.flatMap((c) => c.genrank.map((g) => g.slug)));
  const lowCalorie = lowNames.length ? { slug: lowCalorieQuestion, names: lowNames.length, linkedNames: lowNames.filter((p) => cupSlugs.has(p.slug)).length } : null;

  // 화면에 쓰는 것만 남긴다
  const usedIds = new Set([...ramen, ...resting.map((p) => p.id), ...mealItems.flatMap((i) => i.productId ?? [])]);
  const usedProducts = Object.fromEntries(Object.entries(products).filter(([id]) => usedIds.has(id)));
  const usedSlugs = new Set([...Object.values(usedProducts).flatMap((p) => p.mentions.map((m) => m.slug)), ...(counted ? insight.questions : [])]);

  // 브랜드: 이 서비스가 쓰는 질문에서 그 브랜드 이름이 나온 답변 수
  const brands = config.brands.flatMap((name) => {
    const old = prior?.brands.find((b) => b.name === name);
    const entity = entityByName.get(name) ?? (old && { name, slug: old.slug });
    if (!entity) {
      log(`브랜드 제외: ${name}(GenRank 응답에 없음)`);
      return [];
    }
    const mentions = snap.questions.filter((q) => usedSlugs.has(q.slug)).flatMap((q) => q.products.filter((p) => p.slug === entity.slug && p.answersLatest > 0).map((p) => ({ slug: q.slug, answers: p.answersLatest, bestRank: p.bestRankLatest, entity: { name: p.name, slug: p.slug } })));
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
    // 이전 주와 견준 결과는 week.ts가 붙인다
    news: null,
  };
  data.fresh = findFresh(data, snap);
  log(`이번 주 새 한 끼: ${data.fresh ? data.fresh.menus.map((m) => `${products[m.productId].name}(메뉴 ${m.items.length}개)`).join(", ") : "없음"}`);
  log(`한 끼 후보: 제품 ${mealItems.length - recipes.length}개, 레시피 ${recipes.length}개`);
  log(`라면 ${ramen.length}개, 제품 ${usedIds.size}개(이번 주 추천 ${Object.keys(products).length}개 중), 질문 ${usedSlugs.size}개, 주 ${data.weekStart}`);
  return data;
}
