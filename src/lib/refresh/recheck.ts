/**
 * 이미 공개한 제품의 영양값을 식약처 DB에서 다시 받은 값과 견준다.
 * 같은 식품코드의 작은 변경만 자동으로 반영한다. 나머지는 전에 확인한 값을 두고 사람에게 넘긴다(held).
 */
import { confirmNutrition, type ConfirmedNutrition } from "../food/confirm";
import { judge } from "../food/match";
import type { FoodItem } from "../food/nutrition";
import type { AppData, NutritionValues, ProductNutrition } from "../plan/types";
import { cupMatches, dbQuery, menuMatches, toNutrition } from "./lookup";
import { impossiblePer100 } from "./validate";

export interface Target {
  foodCode: string;
  label: string;
  dbName: string;
  query: string;
}

type Entry = Target & {
  values: NutritionValues;
  amount: string;
  maker: string | null;
  confirm: (items: FoodItem[]) => ConfirmedNutrition | null;
  apply: (n: ProductNutrition) => void;
};

function entries(data: AppData): Entry[] {
  const out: Entry[] = [];
  for (const p of Object.values(data.products)) {
    const n = p.nutrition;
    if (!n?.perPackage) continue;
    out.push({
      foodCode: n.foodCode,
      label: p.name,
      dbName: n.dbName,
      query: dbQuery(n.dbName),
      values: n.perPackage,
      amount: `${n.packageAmount}${n.unit}`,
      maker: n.maker,
      confirm: (items) => (p.cupSize ? cupMatches(n.dbName, items) : confirmNutrition(p.name, judge(p.name, items).items)),
      apply: (x) => {
        p.nutrition = { ...x, rule: n.rule };
        for (const i of data.meal.items) if (i.id === p.id) Object.assign(i, { values: x.perPackage, db: { name: x.dbName, updatedAt: x.updatedAt } });
      },
    });
  }
  for (const i of data.meal.items)
    if (i.id.startsWith("food:"))
      out.push({
        foodCode: i.id.slice(5),
        label: i.name,
        dbName: i.db!.name,
        query: dbQuery(i.db!.name),
        values: i.values,
        amount: i.amount!,
        maker: null,
        confirm: (items) => menuMatches(data.products[i.productId!].name, i.db!.name, items),
        apply: (x) => void Object.assign(i, { values: x.perPackage, db: { name: x.dbName, updatedAt: x.updatedAt } }),
      });
  return out;
}

/** 오래 확인하지 않은 것부터 limit개 */
export function dueTargets(data: AppData, checked: Record<string, string>, before: string, limit: number): Target[] {
  return entries(data)
    .filter((e) => (checked[e.foodCode] ?? "") <= before)
    .sort((a, b) => (checked[a.foodCode] ?? "").localeCompare(checked[b.foodCode] ?? "") || a.foodCode.localeCompare(b.foodCode))
    .slice(0, limit)
    .map(({ foodCode, label, dbName, query }) => ({ foodCode, label, dbName, query }));
}

const CORE = ["energyKcal", "sodiumMg", "proteinG"] as const;
/** 열량·나트륨·단백질이 이보다 크게 바뀌면 입력 실수이거나 다른 제품일 수 있어 사람이 본다 */
const MAX_CHANGE = 0.3;

function holdReason(e: Entry, fresh: ProductNutrition | null): string | null {
  if (!fresh) return "같은 이름의 항목을 DB에서 찾지 못함";
  if (fresh.foodCode !== e.foodCode) return `같은 이름의 다른 식품코드가 더 최근에 등록됨(${fresh.foodCode})`;
  if (e.maker !== null && fresh.maker !== e.maker) return `제조사가 바뀜(${e.maker} → ${fresh.maker ?? "없음"})`;
  if (!fresh.perPackage || `${fresh.packageAmount}${fresh.unit}` !== e.amount) return `1개 양이 바뀜(${e.amount} → ${fresh.packageAmount ?? "없음"}${fresh.packageAmount ? fresh.unit : ""})`;
  const wrong = impossiblePer100(fresh.per100);
  if (wrong) return `있을 수 없는 값(${wrong})`;
  for (const k of CORE) {
    const [a, b] = [e.values[k], fresh.perPackage[k]];
    if (a !== null && b === null) return `${k} 값이 DB에서 없어짐`;
    if (a !== null && b !== null && Math.abs(b - a) > Math.max(1, a * MAX_CHANGE)) return `${k}가 크게 바뀜(${a} → ${b})`;
  }
  return null;
}

export interface Recheck {
  data: AppData;
  checked: string[];
  changes: string[];
  held: Record<string, { label: string; reason: string }>;
}

/** answered: 응답을 받은 검색어와 결과. 검색어가 DB 이름에 들어 있으면 그 제품의 같은 이름 항목이 모두 들어 있다 */
export function recheck(prior: AppData, answered: { query: string; items: FoodItem[] }[]): Recheck {
  const data = structuredClone(prior);
  const result: Recheck = { data, checked: [], changes: [], held: {} };
  for (const e of entries(data)) {
    // 결과가 100건에서 잘리면 같은 이름이 빠졌을 수 있다. 그 제품 이름으로 직접 찾은 것만 믿는다
    const hit = answered.find((a) => a.query === e.query) ?? answered.find((a) => a.items.length < 100 && dbQuery(e.dbName).includes(a.query));
    if (!hit) continue;
    const c = e.confirm(hit.items);
    const fresh = c && toNutrition(c, hit.items.find((i) => i.foodCode === c.foodCode));
    result.checked.push(e.foodCode);
    const reason = holdReason(e, fresh);
    if (reason) {
      result.held[e.foodCode] = { label: e.label, reason };
      continue;
    }
    for (const [k, v] of Object.entries(fresh!.perPackage!)) {
      const old = e.values[k as keyof NutritionValues];
      if (old !== v) result.changes.push(`${e.label} ${k}: ${old ?? "정보 없음"} → ${v ?? "정보 없음"}`);
    }
    e.apply(fresh!);
  }
  return result;
}
