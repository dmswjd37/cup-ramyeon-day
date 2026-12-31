/**
 * 한 끼 랜덤 추천: 식사 방식 → 자리(밥·메인·곁들임)마다 후보를 섞음 → 조합.
 * - 섞는 순서는 seed로 정해져 같은 seed면 같은 결과다(다시 그려도 바뀌지 않는다). 새로 뽑기 = 새 seed.
 * - 섞은 순서대로 보며 라면과 합쳐 하루 나트륨 기준 안에 드는 첫 조합.
 * - 고른 방식에 기준(100%) 안에 드는 것이 하나도 없을 때만 130%까지 넓힌다(sodiumCap). 그래도 없으면 null (사용자 결정 2026-12-30).
 */
import { NUTRIENT_KEYS, type Nutrients } from "../nutrition/types";
import type { AppData, MealItem, MealSlot, MealStyle } from "./types";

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
const compose = (base: MealItem | null, main: MealItem | null, side: MealItem | null): Meal => ({ base: main?.bowl ? null : base, main, side });

/** 고른 것(picks)은 그대로 두고, 고르지 않은 자리만 랜덤 조합으로 채운다. 후보에 없는 id는 고르지 않은 것으로 본다. 기준 안에 드는 조합이 없으면 null */
export function chooseMeal(options: MealOptions, picks: MealPicks, remainingSodiumMg: number): Meal | null {
  const pool = (slot: MealSlot): (MealItem | null)[] => {
    const picked = options[slot].find((i) => i.id === picks[slot]);
    return picked ? [picked] : options[slot].length ? options[slot] : [null];
  };
  for (const main of pool("main"))
    for (const side of pool("side"))
      for (const base of pool("base")) {
        const meal = compose(base, main, side);
        if (mealTotal(meal).sodiumMg <= remainingSodiumMg) return meal;
      }
  return null;
}

/** 후보는 모두 열량·단백질·나트륨 값이 있는 것만 담는다(scripts/build-app-data.ts에서 확인) */
export function mealTotal(meal: Meal) {
  const sum = (k: "energyKcal" | "proteinG" | "sodiumMg") => items(meal).reduce((s, i) => s + i.values[k]!, 0);
  return { energyKcal: sum("energyKcal"), proteinG: sum("proteinG"), sodiumMg: sum("sodiumMg") };
}

/** 차트용 합계. 한 음식이라도 값이 없으면 그 항목은 null(0으로 치지 않는다). 식이섬유는 DB에 쓸 값이 없다 */
export function mealNutrients(meal: Meal): Nutrients {
  const sum = (k: (typeof NUTRIENT_KEYS)[number]) =>
    items(meal).reduce<number | null>((s, i) => {
      const x = k === "fiberG" ? null : i.values[k];
      return s === null || x === null ? null : s + x;
    }, 0);
  return Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, sum(k)])) as Nutrients;
}

/** 곁들임·밥을 잘 고르면 기준 안에 들 수 있는 메인 */
export const fittingMains = (options: MealOptions, remainingSodiumMg: number) => options.main.filter((i) => chooseMeal(options, { main: i.id }, remainingSodiumMg));

/** 기준 안에 드는 한 끼가 하나도 없을 때 넓히는 한도(하루 나트륨 기준 대비). 서비스가 정한 값이며 공식 기준이 아니다 */
export const RELAXED_RATIO = 1.3;

/** 한 끼에 쓸 수 있는 나트륨. 기준 안에 드는 것이 있으면 남은 양 그대로, 하나도 없으면 130%까지 */
export function sodiumCap(options: MealOptions, remainingSodiumMg: number, limitMg: number): { capMg: number; relaxed: boolean } {
  const relaxed = !chooseMeal(options, {}, remainingSodiumMg);
  return { capMg: relaxed ? remainingSodiumMg + Math.round(limitMg * (RELAXED_RATIO - 1)) : remainingSodiumMg, relaxed };
}

/** 「다른 것」: 나머지 자리는 두고 이 자리만, 기준 안에 드는 다음 후보로. 바꿀 것이 없으면 null */
export function swapSlot(options: MealOptions, meal: Meal, slot: MealSlot, remainingSodiumMg: number): MealPicks | null {
  const list = options[slot];
  const at = list.findIndex((i) => i.id === meal[slot]?.id);
  for (let n = 1; n < list.length; n++) {
    const picks: MealPicks = { base: meal.base?.id, main: meal.main?.id, side: meal.side?.id, [slot]: list[(at + n) % list.length].id };
    if (chooseMeal(options, picks, remainingSodiumMg)) return picks;
  }
  return null;
}

/** 「다시 뽑기」: 다른 메인으로. 기준 안에 드는 메인이 하나뿐이면 곁들임, 그다음 밥을 바꾼다. options는 새 seed로 섞은 것이어야 한다 */
export function reroll(options: MealOptions, meal: Meal, remainingSodiumMg: number): MealPicks | null {
  const other = fittingMains(options, remainingSodiumMg).find((i) => i.id !== meal.main?.id);
  if (other) return { main: other.id };
  return swapSlot(options, meal, "side", remainingSodiumMg) ?? (meal.base && swapSlot(options, meal, "base", remainingSodiumMg));
}
