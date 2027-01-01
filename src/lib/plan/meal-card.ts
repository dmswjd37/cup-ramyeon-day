/**
 * 저장·공유하는 식판 그림에 넣는 내용. 나이대·성별·하루 기준값은 받지 않아서 그림에 들어갈 수 없다.
 * 기준을 넘었는지는 항목 이름만 적는다(얼마나 넘었는지를 적으면 기준값과 나이대를 짐작할 수 있다).
 */
import { NUTRIENT_LABEL } from "../nutrition/types";
import { foodLook, type FoodLook } from "./food-look";
import { mealTotal, type Meal, type MealFit } from "./meal";
import { displayName } from "./recommend";
import { mealItems } from "./shopping";
import type { AppProduct, MealSlot } from "./types";

export interface MealCardData {
  cup: { name: string; energyKcal: number | null; proteinG: number | null; sodiumMg: number | null };
  foods: { slot: MealSlot; label: string; name: string; look: FoodLook }[];
  meal: { energyKcal: number; proteinG: number; sodiumMg: number };
  /** 비교용 한 끼면 그 이유. 아니면 null */
  compare: string | null;
  weekStart: string;
  sources: string[];
}

export function mealCard({ ramen, meal, fit, weekStart, label }: { ramen: AppProduct; meal: Meal; fit: MealFit; weekStart: string; label: (slot: MealSlot) => string }): MealCardData {
  const { energyKcal, proteinG, sodiumMg } = ramen.nutrition!.perPackage!;
  const items = mealItems(meal);
  const over = [...(fit.sodiumExcessMg > 0 ? [NUTRIENT_LABEL.sodiumMg] : []), ...fit.over.map((k) => NUTRIENT_LABEL[k])];
  return {
    cup: { name: displayName(ramen.name), energyKcal, proteinG, sodiumMg },
    foods: items.map((i) => ({ slot: i.slot, label: label(i.slot), name: displayName(i.name), look: foodLook(i) })),
    meal: mealTotal(meal),
    compare: fit.ok ? null : over.length ? `컵라면과 합치면 하루 참고 기준보다 많아요: ${over.join("·")}` : "몇 번에 먹는 양인지 확인되지 않은 메뉴가 있어요",
    weekStart,
    sources: [
      `컵라면·제품 추천: GenRank.com ${weekStart} 주 측정`,
      `영양값: 식약처 식품영양성분DB${items.some((i) => i.recipe) ? " · 레시피: 식약처 조리식품 레시피 DB" : ""}`,
    ],
  };
}

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
export const amountText = (v: number | null, unit: string) => (v === null ? "정보 없음" : `${nf.format(v)}${unit}`);
export const plus = (a: number | null, b: number) => (a === null ? null : a + b);

/** 그림을 쓸 수 없을 때 대신 복사하는 글. 그림과 같은 내용이다 */
export function menuText(c: MealCardData): string {
  const line = (v: { energyKcal: number | null; proteinG: number | null; sodiumMg: number | null }) =>
    `열량 ${amountText(v.energyKcal, "kcal")}, 단백질 ${amountText(v.proteinG, "g")}, 나트륨 ${amountText(v.sodiumMg, "mg")}`;
  return [
    `[컵라면 먹은 날]${c.compare ? " 비교용 한 끼" : ""}`,
    `컵라면: ${c.cup.name}`,
    "다음 한 끼",
    ...c.foods.map((f) => `- ${f.label}: ${f.name}`),
    `한 끼: ${line(c.meal)}`,
    `컵라면과 합치면: ${line({ energyKcal: plus(c.cup.energyKcal, c.meal.energyKcal), proteinG: plus(c.cup.proteinG, c.meal.proteinG), sodiumMg: plus(c.cup.sodiumMg, c.meal.sodiumMg) })}`,
    ...(c.compare ? [`비교용: ${c.compare}`] : []),
    ...c.sources,
  ].join("\n");
}

/** 글자 폭(글자 크기를 1로 볼 때의 어림값) */
const wide = (c: string) => (/[\u1100-\uffdc]/.test(c) ? 1 : c === " " ? 0.32 : 0.64);
export const textWidth = (s: string) => [...s].reduce((w, c) => w + wide(c), 0);

/** SVG에는 줄바꿈이 없어 낱말 단위로 나눈다. 한 낱말이 길면 글자에서 끊고, 줄이 모자라면 끝을 …로 줄인다 */
export function wrap(text: string, em: number, maxLines: number): string[] {
  const lines = [""];
  for (const word of text.split(" ")) {
    const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (textWidth(joined) <= em) {
      lines[lines.length - 1] = joined;
      continue;
    }
    if (lines.at(-1)) lines.push("");
    for (const c of word) {
      if (textWidth(lines.at(-1)! + c) > em) lines.push("");
      lines[lines.length - 1] += c;
    }
  }
  if (lines.length <= maxLines) return lines;
  const cut = lines.slice(0, maxLines);
  while (textWidth(cut[maxLines - 1]) > em - 1) cut[maxLines - 1] = cut[maxLines - 1].slice(0, -1);
  cut[maxLines - 1] += "…";
  return cut;
}
