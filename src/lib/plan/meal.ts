/**
 * 한 끼 추천: 식사 방식 → 자리(밥·메인·곁들임)마다 후보 → 조합 → 비교 → 남은 조합 중 랜덤.
 *
 * 처음 추천·다시 뽑기·흔들기·「다른 것」 모두 같은 평가(evaluateMeal)를 쓴다.
 * 비교 순서(점수·가중치 없이 앞 단계부터 차례로 본다. 기준은 모두 2025 한국인 영양소 섭취기준):
 *  1) 라면과 합친 나트륨이 하루 참고 기준 이내인 조합. 하나라도 있으면 넘는 조합은 후보에서 뺀다.
 *     하나도 없으면 그 방식의 조합 중 나트륨이 적은 쪽 LOW_SODIUM_SHARE에서만 고른다(비교 후보라고 알린다).
 *     나트륨만 보면 양이 적은 메뉴로 쏠리므로, 열량이 적은 절반과 많은 절반에서 각각 후보를 추려 합친다.
 *  2) 나트륨 말고 하루 참고 기준을 넘는 항목(열량·탄수화물·지방·포화지방·당류·트랜스지방·콜레스테롤) 수가 적은 것.
 *  3) 몇 번에 먹는 양인지 확인되지 않은 음식(portion)이 없는 것.
 *  4) 라면과 합친 열량 중 탄수화물·단백질·지방의 비율이 에너지적정비율 안에 드는 항목 수가 많은 것.
 *  5) 값을 확인하지 못한 항목 수가 적은 것.
 *  같은 순위가 메인 MIN_MAINS종보다 적으면 4)·5)의 다음 순위까지 넣는다(다시 뽑기에서 같은 것만 나오지 않게).
 *  2)·3)이 더 나쁜 조합은 종류가 모자라도 넣지 않는다.
 * LOW_SODIUM_SHARE와 MIN_MAINS는 랜덤 후보를 추리는 기술적 규칙이며 영양 기준이 아니다.
 *
 * 나이대·성별을 고르기 전의 「기본 추천」은 위 비교를 쓰지 않는다. basicMeals를 볼 것.
 *
 * 섞는 순서는 seed로 정해져 같은 seed면 같은 결과다(다시 그려도 바뀌지 않는다). 새로 뽑기 = 새 seed.
 */
import { ENERGY_SHARE, type Reference } from "../nutrition/reference";
import { NUTRIENT_KEYS, type NutrientKey, type Nutrients } from "../nutrition/types";
import type { AppData, MealItem, MealSlot, MealStyle, NutritionValues } from "./types";

export const MEAL_STYLES: { key: MealStyle; label: string; hint: string }[] = [
  { key: "cook", label: "조금 요리할래", hint: "즉석밥 + 직접 만드는 반찬·국" },
  { key: "simple", label: "간단히 차려 먹을래", hint: "즉석밥·볶음밥·카레를 데워서" },
  { key: "buy", label: "사서 먹을래", hint: "편의점 도시락 + 단백질 음료나 요거트" },
];

export const SLOT_LABEL: Record<MealSlot, string> = { base: "밥", main: "메인", side: "곁들임" };

export type MealOptions = Record<MealSlot, MealItem[]>;
/** 밥이 들어 있는 메인(도시락·볶음밥)이면 base는 null */
export type Meal = Record<MealSlot, MealItem | null>;
export type MealPicks = Partial<Record<MealSlot, string>>;

/** seed(0~1)로 순서가 정해지는 섞기(Fisher–Yates, 난수는 mulberry32) */
function shuffle<T>(list: T[], seed: number): T[] {
  let a = Math.floor(seed * 2 ** 32);
  const random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function mealOptions(data: AppData, style: MealStyle, seed: number): MealOptions {
  const of = (slot: MealSlot) => shuffle(data.meal.items.filter((i) => i.slot === slot && i.styles.includes(style)), seed);
  return { base: of("base"), main: of("main"), side: of("side") };
}

const items = (m: Meal) => [m.base, m.main, m.side].filter((x) => x !== null);

/** 소수 계산 오차(mg) */
const EPSILON = 0.05;
const LOW_SODIUM_SHARE = 0.1;
const MIN_MAINS = 5;

/** 후보는 모두 열량·단백질·나트륨 값이 있는 것만 담는다(scripts/build-app-data.ts에서 확인) */
export function mealTotal(meal: Meal) {
  const sum = (k: "energyKcal" | "proteinG" | "sodiumMg") => items(meal).reduce((s, i) => s + i.values[k]!, 0);
  return { energyKcal: sum("energyKcal"), proteinG: sum("proteinG"), sodiumMg: sum("sodiumMg") };
}

/** 차트용 합계. 한 음식이라도 값이 없으면 그 항목은 null(0으로 치지 않는다) */
export function mealNutrients(meal: Meal): Nutrients {
  const sum = (k: (typeof NUTRIENT_KEYS)[number]) =>
    items(meal).reduce<number | null>((s, i) => {
      const x = i.values[k];
      return s === null || x === null ? null : s + x;
    }, 0);
  return Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, sum(k)])) as Nutrients;
}

/** 먹은 라면과 그 사람의 하루 참고 기준 */
export interface MealContext {
  eaten: NutritionValues;
  reference: Record<NutrientKey, Reference | null>;
}

/** 탄수화물·단백질·지방이 열량에서 차지하는 비율 중 에너지적정비율(12세 이상 같음) 안에 드는 수(0~3). 세 값을 다 알 때만 부른다 */
function balancedShares(carb: number, protein: number, fat: number): number {
  const whole = carb * 4 + protein * 4 + fat * 9;
  if (whole <= 0) return 0;
  const inShare = (kcal: number, { min, max }: { min: number; max: number }) => (kcal * 100 >= min * whole && kcal * 100 <= max * whole ? 1 : 0);
  return inShare(carb * 4, ENERGY_SHARE.carbG) + inShare(protein * 4, ENERGY_SHARE.proteinG) + inShare(fat * 9, ENERGY_SHARE.fatG);
}

/** 나트륨(1단계)과 단백질·식이섬유(채우는 기준)를 뺀 비교 항목 */
const COMPARED = ["energyKcal", "carbG", "fatG", "satFatG", "transFatG", "cholesterolMg", "sugarG"] as const;
const upperOf = (r: Reference | null) => r?.range?.max ?? r?.value ?? null;

export interface MealFit {
  /** 라면과 합친 나트륨에서 하루 참고 기준을 뺀 값(mg). 0 이하면 기준 이내 */
  sodiumExcessMg: number;
  /** 하루 참고 기준을 넘는 항목. 모르는 값이 있어도 아는 값만으로 이미 넘으면 센다 */
  over: NutrientKey[];
  /** 적정비율 안에 드는 항목 수(0~3). 열량 구성을 모르면 0 */
  balanced: number;
  /** 값이 없어 비교하지 못한 항목 */
  unknown: NutrientKey[];
  /** 몇 번에 먹는 양인지 확인되지 않은 음식 */
  portion: MealItem[];
  /** 나트륨과 값을 아는 다른 항목이 모두 기준 이내이고 분량도 확인됨. 아니면 비교 후보다 */
  ok: boolean;
}

export function evaluateMeal(meal: Meal, { eaten, reference }: MealContext): MealFit {
  const foods = [eaten];
  for (const i of [meal.base, meal.main, meal.side]) if (i) foods.push(i.values);
  /** 아는 값의 합과, 모르는 값이 있는지 */
  const add = (k: NutrientKey): [sum: number, missing: boolean] => {
    let sum = 0;
    let missing = false;
    for (const f of foods) {
      const x = f[k];
      if (x === null) missing = true;
      else sum += x;
    }
    return [sum, missing];
  };
  const over: NutrientKey[] = [];
  const unknown: NutrientKey[] = [];
  for (const k of COMPARED) {
    const max = upperOf(reference[k]);
    if (max === null) continue;
    const [sum, missing] = add(k);
    if (sum > max) over.push(k);
    else if (missing) unknown.push(k);
  }
  const [carb, noCarb] = add("carbG");
  const [protein, noProtein] = add("proteinG");
  const [fat, noFat] = add("fatG");
  const balanced = noCarb || noProtein || noFat ? 0 : balancedShares(carb, protein, fat);
  const portion = items(meal).filter((i) => i.portion);
  // 소수 계산 오차로 기준과 같은 값이 넘은 것으로 보이지 않게 한다
  const sodiumExcessMg = Math.round((add("sodiumMg")[0] - (reference.sodiumMg?.value ?? 0)) * 10) / 10;
  return { sodiumExcessMg, over, balanced, unknown, portion, ok: sodiumExcessMg <= 0 && !over.length && !portion.length };
}

/** 앞자리부터 비교하는 순위. 작을수록 먼저. 나트륨은 따로 먼저 본다 */
const rankOf = (f: MealFit) => [f.over.length, f.portion.length ? 1 : 0, 3 - f.balanced, f.unknown.length].join("");

/** 밥·메인·곁들임을 갖춘 조합. 밥이 없는 메인은 밥 후보가 있어야 만들 수 있다 */
function* combos(options: MealOptions): Generator<Meal> {
  for (const main of options.main) for (const side of options.side) for (const base of main.bowl ? [null] : options.base) yield { base, main, side };
}
const keyOf = (m: Meal) => `${m.side?.id}|${m.base?.id ?? ""}`;

/**
 * 결과 상태.
 * within: 기준 이내 후보가 있음 / other-style: 이 방식에는 없고 다른 방식에는 있음 / none-within: 어느 방식에도 없음
 * ramen-over: 컵라면만으로 이미 넘음 / no-data: 조합을 만들 후보가 없음(기준 초과와 다르다)
 */
export type MealState = "within" | "other-style" | "none-within" | "ramen-over" | "no-data";

export interface MealPlan {
  /** 후보의 나트륨 상한(mg): 기준까지 남은 양. 기준 이내 후보가 없으면 적은 쪽 조합의 경계 */
  capMg: number;
  within: boolean;
  /** 추천 후보: 메인 id → 함께 갈 "곁들임|밥". 비어 있으면 만들 조합이 없는 것 */
  pool: Map<string, Set<string>>;
}

/** 라면과 합쳐 나트륨 기준 이내로 맞출 수 있는 메인 수 */
export function countWithin(options: MealOptions, leftMg: number): number {
  const min = (list: MealItem[]) => Math.min(...list.map((i) => i.values.sodiumMg!)); // 빈 목록이면 Infinity → 조합 없음
  const side = min(options.side);
  const base = min(options.base);
  const lowest = options.main.map((m) => m.values.sodiumMg! + side + (m.bowl ? 0 : base));
  return lowest.filter((x) => Number.isFinite(x) && x <= leftMg + EPSILON).length;
}

export const leftSodium = ({ eaten, reference }: MealContext) => (reference.sodiumMg?.value ?? 0) - (eaten.sodiumMg ?? 0);

export function planMeals(options: MealOptions, ctx: MealContext): MealPlan {
  const left = leftSodium(ctx);
  const all = [...combos(options)].map((meal) => ({ meal, sodiumMg: (meal.base?.values.sodiumMg ?? 0) + meal.main!.values.sodiumMg! + meal.side!.values.sodiumMg! }));
  const within = all.some((m) => m.sodiumMg <= left + EPSILON);
  type Candidate = (typeof all)[number];
  /** 나트륨이 적은 쪽 LOW_SODIUM_SHARE의 경계 */
  const lowCap = (list: Candidate[]) => list.map((m) => m.sodiumMg).sort((a, b) => a - b)[Math.ceil(list.length * LOW_SODIUM_SHARE) - 1] ?? 0;
  const under = (list: Candidate[], capMg: number) => ({ capMg, list: list.filter((m) => m.sodiumMg <= capMg).map((m) => ({ ...m, rank: rankOf(evaluateMeal(m.meal, ctx)) })) });

  const parts = [];
  if (within) parts.push(under(all, left + EPSILON));
  else {
    const kcal = (m: Candidate) => mealTotal(m.meal).energyKcal;
    const middle = all.map(kcal).sort((a, b) => a - b)[all.length >> 1] ?? 0;
    for (const half of [all.filter((m) => kcal(m) < middle), all.filter((m) => kcal(m) >= middle)]) if (half.length) parts.push(under(half, lowCap(half)));
  }

  // 다른 기준 초과 수와 분량 확인(순위 앞 두 자리)은 가장 나은 것만 남긴다
  const best = parts.flatMap((p) => p.list.map((m) => m.rank.slice(0, 2))).sort()[0];
  const pool: MealPlan["pool"] = new Map();
  for (const { list } of parts) {
    const mains = new Set<string>();
    const fit = list.filter((m) => m.rank.startsWith(best));
    for (const rank of [...new Set(fit.map((m) => m.rank))].sort()) {
      if (mains.size >= MIN_MAINS) break;
      for (const { meal } of fit.filter((m) => m.rank === rank)) {
        const id = meal.main!.id;
        mains.add(id);
        if (!pool.has(id)) pool.set(id, new Set());
        pool.get(id)!.add(keyOf(meal));
      }
    }
  }
  return { capMg: Math.max(0, ...parts.map((p) => p.capMg)), within, pool };
}

/**
 * 기본 추천 후보: 나이대·성별을 모를 때. 누구의 하루 기준과도 견주지 않고, 한 끼 자체의 구성만 본다.
 *  1) 먹는 양이 확인된 음식만(portion 없음)
 *  2) 한 끼의 탄수화물·단백질·지방 비율 중 2가지 이상이 에너지적정비율 안
 *  3) 열량이 적은 절반과 많은 절반에서 각각 나트륨이 적은 쪽 절반(양이 적은 메뉴로 쏠리지 않게)
 * 먹은 컵라면으로 후보를 줄이지 않는다. 메인이 MIN_MAINS종보다 적으면 2), 3)의 차례로 조건을 푼다.
 * 「2가지」와 「절반」은 후보를 추리는 기술적 규칙이며 영양 기준이 아니다. 다른 방식과 견준 결과는 reports/first-visit.md.
 */
export function basicMeals(options: MealOptions): MealPlan {
  const all = [...combos(options)].map((meal) => ({ meal, ...mealTotal(meal) }));
  const middle = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;
  const kcal = middle(all.map((m) => m.energyKcal));
  const caps = [true, false].map((light) => middle(all.filter((m) => m.energyKcal < kcal === light).map((m) => m.sodiumMg)));
  const known = all.filter((m) => items(m.meal).every((i) => !i.portion));
  const lower = known.filter((m) => m.sodiumMg <= caps[m.energyKcal < kcal ? 0 : 1]);
  const even = lower.filter(({ meal }) => {
    const { carbG, proteinG, fatG } = mealNutrients(meal);
    return carbG !== null && proteinG !== null && fatG !== null && balancedShares(carbG, proteinG, fatG) >= 2;
  });
  const enough = (list: typeof all) => new Set(list.map((m) => m.meal.main!.id)).size >= MIN_MAINS;
  const pool: MealPlan["pool"] = new Map();
  for (const { meal } of [even, lower, known].find(enough) ?? all) pool.set(meal.main!.id, (pool.get(meal.main!.id) ?? new Set()).add(keyOf(meal)));
  return { capMg: Infinity, within: false, pool };
}

export function mealState(plan: MealPlan, ctx: MealContext, otherStyleWithin: boolean): MealState {
  if (!plan.pool.size) return "no-data";
  if (leftSodium(ctx) < 0) return "ramen-over";
  return plan.within ? "within" : otherStyleWithin ? "other-style" : "none-within";
}

/**
 * 추천 후보 중 섞인 순서로 첫 조합(메인이 고르게 나온다). mainId를 주면 그 메인으로만.
 * seen: 전에 본 메인 id(오래된 것부터). 추천 후보 안에서 차례만 뒤로 미룬다. 후보를 모두 봤으면 가장 오래전에 본 것, 하나뿐이면 그것이 나온다
 */
export function pickMeal(options: MealOptions, plan: MealPlan, mainId?: string, seen: string[] = []): Meal | null {
  const main = leastRecent(options.main.filter((i) => plan.pool.has(i.id) && (!mainId || i.id === mainId)), (i) => i.id, seen);
  if (!main) return null;
  for (const meal of combos({ ...options, main: [main] })) if (plan.pool.get(main.id)!.has(keyOf(meal))) return meal;
  return null;
}

export const picksOf = (meal: Meal): MealPicks => ({ base: meal.base?.id, main: meal.main?.id, side: meal.side?.id });

/** 고른 것(picks)은 그대로 두고 빈 자리만 채운다. 후보에 없는 id는 고르지 않은 것으로 본다. 나트륨이 capMg를 넘지 않는 조합이 없으면 null */
export function chooseMeal(options: MealOptions, picks: MealPicks, capMg: number): Meal | null {
  const only = (slot: MealSlot) => {
    const picked = options[slot].find((i) => i.id === picks[slot]);
    return picked ? [picked] : options[slot];
  };
  for (const meal of combos({ base: only("base"), main: only("main"), side: only("side") })) if (mealTotal(meal).sodiumMg <= capMg) return meal;
  return null;
}

/** 가장 오래전에 나온 것부터(안 나온 것이 맨 앞). 같으면 원래 순서 */
export const leastRecent = <T>(list: T[], idOf: (x: T) => string, recent: string[]): T | undefined =>
  list.map((x) => ({ x, at: recent.lastIndexOf(idOf(x)) })).sort((a, b) => a.at - b.at)[0]?.x;

/** 기준을 만족하는 것이 모자랄 때 「다른 것」에 보여 줄 비교 후보 수 */
const COMPARE_ITEMS = 5;

/**
 * 「다른 것」: 나머지 자리는 두고 이 자리만 바꾼다. 바꾼 식판 전체를 추천과 같은 평가로 다시 본다.
 * - 기준을 만족하는(ok) 것이 있으면 그것부터. 지금 것 말고 볼 것이 없을 때만 비교 후보를 넣는다.
 * - 비교 후보: 나트륨은 기준 이내인 것 먼저, 그다음 나트륨이 적은 것.
 * recent: 이번 조건에서 이미 나온 음식 id(오래된 것부터)
 */
export function swapSlot(options: MealOptions, meal: Meal, slot: MealSlot, ctx: MealContext, recent: string[] = []): MealPicks | null {
  const now = meal[slot]?.id;
  const all = options[slot].flatMap((i) => {
    // 밥이 없는 메인으로 바꾸면 밥 자리가 새로 생긴다: 밥 후보 중 첫 번째
    const next = chooseMeal(options, { ...picksOf(meal), [slot]: i.id }, Infinity);
    return next ? [{ id: i.id, next, fit: evaluateMeal(next, ctx) }] : [];
  });
  const byRank = (list: typeof all) => [...list].sort((a, b) => rankOf(a.fit).localeCompare(rankOf(b.fit)));
  const ok = byRank(all.filter((c) => c.fit.ok));
  const rest = all.filter((c) => !c.fit.ok);
  const low = rest.filter((c) => c.fit.sodiumExcessMg > 0).sort((a, b) => a.fit.sodiumExcessMg - b.fit.sodiumExcessMg).slice(0, COMPARE_ITEMS);
  const compare = [...byRank(rest.filter((c) => c.fit.sodiumExcessMg <= 0)), ...byRank(low)].slice(0, COMPARE_ITEMS);
  const list = (ok.length > 1 ? ok : [...ok, ...compare]).filter((c) => c.id !== now);
  const picked = leastRecent(list, (c) => c.id, recent);
  return picked ? picksOf(picked.next) : null;
}

/** 기본 추천의 「다른 것」: 나머지 자리는 두고 이 자리만, 기본 추천 후보 안에서 바꾼다. 최근에 나온 것은 뒤로 미룬다 */
export function swapBasic(options: MealOptions, plan: MealPlan, meal: Meal, slot: MealSlot, recent: string[] = []): MealPicks | null {
  const list = options[slot].flatMap((i) => {
    if (i.id === meal[slot]?.id) return [];
    const next: Meal = { ...meal, [slot]: i };
    // 메인이 바뀌면 밥 자리가 없어지거나 새로 생긴다. 새로 생기면 후보에 드는 첫 밥
    const bases = next.main!.bowl ? [null] : next.base ? [next.base] : options.base;
    const base = bases.find((b) => plan.pool.get(next.main!.id)?.has(keyOf({ ...next, base: b })));
    return base === undefined ? [] : [{ id: i.id, next: { ...next, base } }];
  });
  const picked = leastRecent(list, (c) => c.id, recent);
  return picked ? picksOf(picked.next) : null;
}

/**
 * 「다시 뽑기」·흔들기: 추천 후보 안에서 다른 메인으로. 최근에 나온 메인은 뒤로 미룬다.
 * 후보 메인이 하나뿐이면 추천 후보 안에서 곁들임·밥을 바꾼다. options는 새 seed로 섞은 것이어야 한다.
 */
export function reroll(options: MealOptions, plan: MealPlan, meal: Meal, recent: string[] = []): MealPicks | null {
  const main = leastRecent(options.main.filter((i) => i.id !== meal.main?.id && plan.pool.has(i.id)), (i) => i.id, recent);
  const picked = main && pickMeal(options, plan, main.id);
  if (picked) return picksOf(picked);
  const now = keyOf(meal);
  const same = options.main.filter((i) => plan.pool.has(i.id));
  const others = [...combos({ ...options, main: same })].filter((m) => keyOf(m) !== now && plan.pool.get(m.main!.id)!.has(keyOf(m)));
  const next = leastRecent(others, (m) => m.side!.id, recent);
  return next ? picksOf(next) : null;
}
