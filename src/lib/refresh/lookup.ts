/** 영양값 찾기 두 가지: 로컬 조회 캐시(cacheLookup), 직전에 확인된 공개 데이터 + 이번에 받은 응답(verifiedLookup) */
import { withAllNutrients } from "../food/cache";
import { confirmNutrition, type ConfirmedNutrition } from "../food/confirm";
import { isProductLine, judge, normalizeName, notProductReason, queryVariants } from "../food/match";
import type { FoodItem } from "../food/nutrition";
import { isMultiServing, packageAmount, parseAmount, perPackage } from "../food/portion";
import type { AppData, MealItem, MealSlot, MealStyle, ProductNutrition } from "../plan/types";
import type { FoodLookup, MenuNutrition } from "./build";

export function toNutrition(c: ConfirmedNutrition, item: FoodItem | undefined): ProductNutrition | null {
  const basis = parseAmount(c.basis);
  // 100g·100mL 기준이 아닌 항목(예: 181g)은 환산이 달라지므로 쓰지 않는다
  if (basis?.value !== 100) return null;
  const unit = basis.unit;
  // 같은 식품코드의 조회 결과를 먼저 쓴다. 연결표(links.json)는 예전 형식이라 항목이 빠져 있을 수 있다
  const per100 = withAllNutrients(item?.nutrients ?? c.nutrients);
  const amount = packageAmount(c.packageWeightRaw ?? item?.weightRaw, unit, item?.category ?? null);
  return { foodCode: c.foodCode, dbName: c.dbName, maker: c.maker, category: item?.category ?? null, per100, unit, packageAmount: amount, perPackage: amount ? perPackage(per100, amount) : null, updatedAt: item?.updatedAt ?? c.updatedAt, rule: c.rule };
}

/** 도시락(사서 먹는 것)은 한 끼로 파는 포장이라 보지 않는다. 같은 시리즈도 DB에 "1식"과 "210g"이 섞여 있다 */
function portionOf(ref: string | null | undefined, n: MenuNutrition, slot: MealSlot, styles: MealStyle[]): MealItem["portion"] {
  return ref && !(slot === "main" && styles.includes("buy")) && isMultiServing(n.packageAmount!, ref) ? { kind: "package", servingRef: ref } : null;
}

export const cupMatches = (db: string, items: FoodItem[]) => confirmNutrition(db, items.filter((i) => i.name === db && i.category === "면류"));
export const menuMatches = (genrank: string, db: string, items: FoodItem[]) => confirmNutrition(genrank, items.filter((i) => normalizeName(i.name) === normalizeName(db)));

export function cacheLookup(byCode: Map<string, FoodItem>, links: Record<string, { status: string; nutrition: ConfirmedNutrition | null }>): FoodLookup {
  const items = [...byCode.values()];
  const from = (c: ConfirmedNutrition | null) => c && toNutrition(c, byCode.get(c.foodCode));
  return {
    link: (p) => links[p.id] && { status: links[p.id].status, nutrition: from(links[p.id].nutrition) },
    cup: (c) => from(cupMatches(c.db, items)),
    menu: (genrank, i) => from(menuMatches(genrank, i.db, items)),
    portion: (_, n, slot, styles) => portionOf(byCode.get(n.foodCode)?.servingRef, n, slot, styles),
  };
}

export interface Miss {
  key: string;
  label: string;
  /** 식약처 DB 검색어. 앞의 것으로 찾으면 뒤는 부르지 않는다 */
  queries: string[];
}

/** %&#+?/\ 가 든 검색어는 DB가 오류를 돌려준다 */
export const dbQuery = (name: string) => name.replace(/[%&#+?/\\]/g, " ").replace(/\s+/g, " ").trim();

/**
 * 이미 공개한 제품은 그 값을 그대로 쓰고, 없는 것만 이번에 받은 응답(fetched)에서 찾는다.
 * 사람이 config에 올린 이름만 이어 준다. 그래도 없으면 misses에 적는다.
 */
export function verifiedLookup(prior: AppData, fetched: FoodItem[], listed: Set<string>): { foods: FoodLookup; misses: Miss[] } {
  const misses: Miss[] = [];
  const byCode = new Map(fetched.map((i) => [i.foodCode, i]));
  const from = (c: ConfirmedNutrition | null) => c && toNutrition(c, byCode.get(c.foodCode));
  const products = Object.values(prior.products);
  const menuItem = new Map(prior.meal.items.map((i) => [i.id, i]));
  const foods: FoodLookup = {
    link(p) {
      const known = prior.products[p.id] ?? products.find((x) => !x.cupSize && x.name === p.name);
      if (known && (known.nutrition || !listed.has(p.name))) return { status: known.linkStatus, nutrition: known.nutrition };
      if (notProductReason(p.name)) return { status: "not-product", nutrition: null };
      if (isProductLine(p.name)) return { status: "product-line", nutrition: null };
      if (!listed.has(p.name)) return { status: "unlinked", nutrition: null };
      const m = judge(p.name, fetched);
      const nutrition = m.verdict === "exact" ? from(confirmNutrition(p.name, m.items)) : null;
      if (nutrition) return { status: "confirmed", nutrition };
      misses.push({ key: `product:${p.name}`, label: p.name, queries: queryVariants(p.name) });
      return { status: "unconfirmed", nutrition: null };
    },
    cup(c, recommended) {
      const known = products.find((p) => p.cupSize && p.name === c.label && p.nutrition?.dbName === c.db);
      const nutrition = known?.nutrition ?? from(cupMatches(c.db, fetched));
      if (!nutrition && recommended) misses.push({ key: `cup:${c.db}`, label: c.label, queries: [dbQuery(c.db)] });
      return nutrition;
    },
    menu(genrank, i) {
      const known = prior.meal.items.find((m) => m.id.startsWith("food:") && m.name === i.name && normalizeName(m.db!.name) === normalizeName(i.db));
      const amount = parseAmount(known?.amount);
      if (known && amount) return { foodCode: known.id.slice(5), dbName: known.db!.name, updatedAt: known.db!.updatedAt, packageAmount: amount.value, unit: amount.unit, perPackage: known.values };
      const n = from(menuMatches(genrank, i.db, fetched));
      if (!n) misses.push({ key: `menu:${i.db}`, label: i.name, queries: [dbQuery(i.db)] });
      return n;
    },
    portion(id, n, slot, styles) {
      const item = byCode.get(n.foodCode);
      return item ? portionOf(item.servingRef, n, slot, styles) : (menuItem.get(id)?.portion ?? null);
    },
  };
  return { foods, misses };
}
