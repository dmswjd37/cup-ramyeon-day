/**
 * 지금 식판 → 장보기 목록. 제품은 이름과 1개 용량, 레시피는 식약처 레시피 DB의 재료 원문을 나눠 담는다.
 * 원문에 없는 재료·양·단위는 만들지 않는다. 나눈 결과에서 글자가 하나라도 빠지거나 늘면 나누지 않고 원문을 그대로 쓴다.
 */
import { MEAL_STYLES, type Meal } from "./meal";
import { displayName } from "./recommend";
import type { MealItem, MealStyle } from "./types";

export interface Ingredient {
  name: string;
  /** 원문에 적힌 양 그대로(예: "75g(3/4모)", "약간"). 적혀 있지 않으면 null */
  amount: string | null;
}

/** 재료가 아닌 것으로 보고 뺀 글자(요리 이름, "양념장" 같은 구분)도 함께 돌려준다 */
export interface ParsedIngredients {
  items: Ingredient[];
  headings: string[];
}

const NUM = "\\d¼½¾⅓⅔";
const VAGUE = "약간|적당량";

/** 괄호 밖의 쉼표로 나눈다. 닫는 괄호가 빠진 줄도 그 줄 안에서만 영향을 준다 */
function splitComma(text: string) {
  const out = [""];
  let depth = 0;
  for (const c of text) {
    if (c === "(") depth++;
    if (c === ")") depth = Math.max(0, depth - 1);
    if (c === "," && depth === 0) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

function readPiece(piece: string): Ingredient {
  // 이름(양) 또는 이름(부위, 양). 닫는 괄호가 빠진 원문도 있다
  const paren = piece.match(new RegExp(`^([^(${NUM}]+)\\(([^()]*)\\)?$`));
  if (paren && new RegExp(`[${NUM}]|${VAGUE}`).test(paren[2])) {
    const parts = paren[2].split(",").map((s) => s.trim());
    const last = parts.at(-1)!;
    const kinds = parts.slice(0, -1);
    const split = kinds.length > 0 && new RegExp(`^[${NUM}]`).test(last) && !kinds.some((k) => new RegExp(`[${NUM}]`).test(k));
    return split ? { name: `${paren[1].trim()}(${kinds.join(", ")})`, amount: last } : { name: paren[1].trim(), amount: paren[2].trim() };
  }
  const plain = piece.match(new RegExp(`^([^${NUM}]*[^${NUM}\\s(])\\s*([${NUM}].*)$`)) ?? piece.match(new RegExp(`^(.+?)\\s*(${VAGUE})$`));
  return plain ? { name: plain[1].trim(), amount: plain[2].trim() } : { name: piece, amount: null };
}

/** 글자와 숫자만 모아 정렬한 것. 나누기 전후가 같은지 견준다 */
const letters = (s: string) => (s.match(/[\p{L}\p{N}]/gu) ?? []).sort().join("");

export function parseIngredients(text: string): ParsedIngredients {
  const items: Ingredient[] = [];
  const headings: string[] = [];
  const lines = text.split(" / ").filter((l) => /[\p{L}\p{N}]/u.test(l));
  const heading = (_: string, x: string) => {
    headings.push(x);
    return "\n";
  };
  lines.forEach((line, i) => {
    const pieces = line
      .replace(/\[([^\]]*)\]/g, heading)
      .split("\n")
      .flatMap((part) =>
        part
          .replace(/\s*\*선택\s*:\s*/g, ", (선택) ")
          .replace(/^[\s●•·*-]+/, "")
          // "소스 : 간장 3g", 그리고 한 줄 안에서 이어지는 "… 2 양념장: 간장 3"
          .replace(/^([^,:()\d]{1,15})\s*:\s*/, heading)
          .replace(/(?<=[\da-z)])\s+\*?([가-힣]{2,8})\s*:\s*/g, heading)
          .replace(/^(재료|양념)\s+/, heading)
          // 쉼표가 빠진 "대파 2.5g 다진 마늘 1.25g"
          .replace(/(\d\s*(?:g|ml|cc)(?:\([^)]*\))?)[.\s]+(?=[가-힣][^()]*\d)/gi, "$1\n")
          .split("\n"),
      )
      .flatMap(splitComma)
      .map((p) => p.replace(/^[\s●•·*-]+/, "").replace(/^\((?!선택)([가-힣]+)\)\s+/, heading).trim())
      .filter((p) => /[\p{L}\p{N}]/u.test(p));
    // 첫 줄에 양 없이 혼자 있는 것은 요리 이름, "고명"은 구분이다
    if (pieces.length === 1 && !new RegExp(`[${NUM}]|${VAGUE}`).test(pieces[0]) && ((i === 0 && lines.length > 1) || pieces[0] === "고명")) {
      headings.push(pieces[0]);
      return;
    }
    for (const p of pieces) {
      const prev = items.at(-1);
      // "표고버섯, 8g" · "케찹 5g,10g": 이름 없이 양만 있으면 앞 재료의 양이다
      if (prev && /^[\d.]+\s*(g|ml)$/i.test(p)) prev.amount = prev.amount ? `${prev.amount}, ${p}` : p;
      else items.push(readPiece(p));
    }
  });
  const kept = [...items.map((x) => x.name + (x.amount ?? "")), ...headings].join("");
  if (letters(kept) === letters(text)) return { items, headings };
  return { items: lines.flatMap(splitComma).map((name) => ({ name, amount: null })), headings: [] };
}

/** 단위 없이 숫자만 적힌 양(원문 "코다리 50") */
export const noUnit = (amount: string | null) => amount !== null && /^[\d.]+(\([^)]*\))?$/.test(amount);

/** g·ml로 시작하는 양만 더할 수 있다. "5g, 10g"처럼 둘이 적힌 것은 더하지 않는다 */
function measure(amount: string | null) {
  const m = amount?.match(/^(\d+(?:\.\d+)?)\s*(g|ml)(\([^)]*\))?$/i);
  return m ? { value: Number(m[1]), unit: m[2].toLowerCase() } : null;
}

export interface ShoppingLine {
  /** 체크 상태를 잇는 값. 메뉴가 바뀌어도 같은 제품·재료면 같다 */
  key: string;
  name: string;
  amount: string | null;
  /** unknown: 원문에 양이 없음 / unit: 단위가 없음 / mixed: 단위가 달라 더하지 않음 / sum: 같은 단위라 더함 */
  note: "unknown" | "unit" | "mixed" | "sum" | null;
  /** 어느 메뉴에 쓰는 재료인지. 제품은 빈 배열 */
  uses: { menu: string; amount: string | null }[];
}

export interface ShoppingList {
  style: MealStyle;
  products: ShoppingLine[];
  ingredients: ShoppingLine[];
  recipes: {
    id: string;
    name: string;
    /** 재료 원문에 적힌 인분. 없으면 null */
    servings: string | null;
    /** DB에 재료가 적혀 있지 않음 */
    empty: boolean;
    steps: string[];
  }[];
  /** 레시피에 물이 있어 목록에서 뺐는지 */
  water: boolean;
}

/** 식판에 놓인 순서: 메인, 밥, 곁들임 */
export const mealItems = (meal: Meal): MealItem[] => [meal.main, meal.base, meal.side].filter((x) => x !== null);

const same = (name: string) => name.replace(/\s+/g, "");

export function shoppingList(meal: Meal, style: MealStyle): ShoppingList {
  const list: ShoppingList = { style, products: [], ingredients: [], recipes: [], water: false };
  const found = new Map<string, { name: string; uses: ShoppingLine["uses"] }>();
  for (const item of mealItems(meal)) {
    const menu = displayName(item.name);
    if (!item.recipe) {
      list.products.push({ key: `p:${item.id}`, name: menu, amount: item.amount, note: item.amount ? null : "unknown", uses: [] });
      continue;
    }
    const { items } = parseIngredients(item.recipe.ingredients);
    const servings = item.recipe.ingredients.match(/\d+\s*인\s*분/)?.[0].replace(/\s/g, "") ?? null;
    list.recipes.push({ id: item.id, name: menu, servings, empty: items.length === 0, steps: item.recipe.steps });
    for (const i of items) {
      if (i.name === "물") {
        list.water = true;
        continue;
      }
      const key = `i:${same(i.name)}`;
      const line = found.get(key) ?? { name: i.name, uses: [] };
      line.uses.push({ menu, amount: i.amount });
      found.set(key, line);
    }
  }
  for (const [key, { name, uses }] of found) {
    if (uses.length === 1) {
      const { amount } = uses[0];
      list.ingredients.push({ key, name, amount, note: amount === null ? "unknown" : noUnit(amount) ? "unit" : null, uses });
      continue;
    }
    const measured = uses.map((u) => measure(u.amount));
    const unit = measured[0]?.unit;
    const sum = measured.every((m) => m && m.unit === unit) ? measured.reduce((s, m) => s + m!.value, 0) : null;
    list.ingredients.push({
      key,
      name,
      amount: sum === null ? uses.map((u) => u.amount ?? "양 안 적힘").join(" + ") : `${Number(sum.toFixed(3))}${unit}`,
      note: sum === null ? "mixed" : "sum",
      uses,
    });
  }
  return list;
}

/** 체크한 재료의 key → 체크할 때의 양. 메뉴가 바뀌어 양이 달라지면 알려 주려고 양도 둔다 */
export type Checked = Record<string, string>;
export const amountOf = (l: ShoppingLine) => l.amount ?? "";
export const linesOf = (list: ShoppingList) => [...list.products, ...list.ingredients];
export const checkedCount = (list: ShoppingList, checked: Checked) => linesOf(list).filter((l) => l.key in checked).length;

export const NOTE_TEXT: Record<NonNullable<ShoppingLine["note"]>, string> = {
  unknown: "양이 적혀 있지 않음",
  unit: "단위가 적혀 있지 않음",
  mixed: "단위가 달라 더하지 않음",
  sum: "여러 곳에 쓰는 양을 더함",
};

/** 레시피 재료가 몇 인분인지 */
export const servingsText = (r: ShoppingList["recipes"][number]) =>
  r.empty ? "재료가 레시피 DB에 적혀 있지 않아요" : r.servings ? `재료는 ${r.servings}` : "재료가 몇 인분인지 적혀 있지 않아요";

/** 재료를 요리별로 묶는다. 두 요리에 모두 쓰는 재료는 따로 묶어 한 번만 적는다 */
export function ingredientGroups(list: ShoppingList): { title: string; note: string | null; lines: ShoppingLine[] }[] {
  const only = (l: ShoppingLine) => (new Set(l.uses.map((u) => u.menu)).size === 1 ? l.uses[0].menu : null);
  return [
    ...list.recipes.map((r) => ({ title: `「${r.name}」 재료`, note: servingsText(r), lines: list.ingredients.filter((l) => only(l) === r.name) })),
    { title: "두 요리에 함께 쓰는 재료", note: null, lines: list.ingredients.filter((l) => only(l) === null) },
  ].filter((g) => g.note !== null || g.lines.length > 0);
}

/** 복사할 글. 나이대·성별·먹은 컵라면은 넣지 않는다 */
export function shoppingText(list: ShoppingList, checked: Checked): string {
  const row = (l: ShoppingLine, count = "") => {
    const note = l.note && l.note !== "sum" ? ` (${NOTE_TEXT[l.note]})` : "";
    return `${l.key in checked ? "☑" : "☐"} ${l.name}${l.amount ? ` ${l.amount}` : ""}${count}${note}`;
  };
  return [
    `[컵라면 먹은 날] 장보기 목록 · ${MEAL_STYLES.find((s) => s.key === list.style)!.label}`,
    ...(list.products.length ? ["", "제품", ...list.products.map((l) => row(l, " · 1개"))] : []),
    ...ingredientGroups(list).flatMap((g) => ["", g.title + (g.note ? ` (${g.note})` : ""), ...g.lines.map((l) => row(l))]),
    ...(list.recipes.length ? ["", "재료 출처: 식약처 조리식품 레시피 DB"] : []),
  ].join("\n");
}
