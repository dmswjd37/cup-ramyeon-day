import jsQR from "jsqr";
import { expect, test } from "vitest";
import appData from "@/data/app-data.json";
import { HOME_QR, HOME_URL, mealCard, menuText } from "@/lib/plan/meal-card";
import type { Meal, MealFit } from "@/lib/plan/meal";
import type { AppProduct, MealItem } from "@/lib/plan/types";

test("공유 그림의 QR 코드를 읽으면 공개 첫 화면 주소만 나온다", () => {
  const scale = 6;
  const quiet = 4;
  const size = (HOME_QR.length + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (HOME_QR[Math.floor(y / scale) - quiet]?.[Math.floor(x / scale) - quiet] === "1") pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
  expect(HOME_QR.every((r) => r.length === HOME_QR.length)).toBe(true);
  expect(jsQR(pixels, size, size)?.data).toBe(HOME_URL);
  expect(new URL(HOME_URL).pathname + new URL(HOME_URL).search + new URL(HOME_URL).hash).toBe("/");
});

const fit: MealFit = { sodiumExcessMg: 290.3, over: [], balanced: 0, unknown: [], portion: [], ok: false };
const food = (slot: MealItem["slot"], energyKcal: number, proteinG: number, sodiumMg: number) =>
  ({ id: slot, name: slot, slot, bowl: true, styles: ["buy"], values: { energyKcal, proteinG, sodiumMg }, portion: null, recipe: null }) as unknown as MealItem;
const cup = Object.values(appData.products).find((p) => p.name === "팔도 킹뚜껑") as unknown as AppProduct;
const cardOf = (meal: Meal) => mealCard({ ramen: cup, meal, fit, weekStart: "2026-12-27", label: (s) => s });

test("합계는 반올림 전 값으로 더하고, 보이는 숫자의 합과 다르면 이유를 적는다", () => {
  // 킹뚜껑 489.5kcal·1,789.7mg + 햄고추장비빔밥 267.5kcal·770.6mg + 더단백 드링크 105kcal·30mg
  const card = cardOf({ base: null, main: food("main", 267.5, 6, 770.6), side: food("side", 105, 20, 30) });
  const text = menuText(card);
  expect(text).toContain("한 끼: 열량 373kcal, 단백질 26g, 나트륨 801mg");
  expect(text).toContain("컵라면과 합치면: 열량 862kcal, 단백질 34g, 나트륨 2,590mg");
  expect(text).toContain("소수점까지 더한 뒤 반올림");
});

test("보이는 숫자의 합이 합계와 같으면 반올림 안내를 넣지 않는다", () => {
  const card = cardOf({ base: null, main: food("main", 300, 6, 700), side: null });
  expect(card.rounding).toBeNull();
  expect(menuText(card)).not.toContain("반올림");
});
