/**
 * 이 기기(localStorage)에만 두는 기록: 최근 먹은 컵라면, 식판에서 본 메인 메뉴, 기억하기로 한 나이대·성별과 먹는 방식, 즐겨찾은 식판.
 * 먹었다고 한 것은 컵라면(recent)뿐이다. 메인 메뉴(seen)는 화면에서 본 것이지 먹은 것이 아니므로 따로 적고, 먹었다고 말하지 않는다.
 * 여기는 읽기·고치기·견주기 규칙만 있고, 실제 저장은 src/components/use-records.ts가 한다.
 *
 * 컵라면은 이름으로 적는다. 식품코드는 식약처 DB가 바뀌면 달라질 수 있지만 이름은 우리가 정해 주소에도 쓰는 값이다.
 */
import { AGE_GROUPS, type AgeGroup, type Sex } from "../plan/kdri";
import { cupStatus, pickableCups } from "../plan/cups";
import { mealTotal, type Meal } from "../plan/meal";
import { displayName } from "../plan/recommend";
import { topicJosa } from "../plan/status";
import type { AppData, AppProduct, MealItem, MealSlot, MealStyle } from "../plan/types";

export const RECORDS_KEY = "cup-ramyeon-day";
export const VERSION = 1;
export const MAX_RECENT = 6;
export const MAX_TRAYS = 20;
export const MAX_SEEN = 60;

export interface SavedReference {
  age: AgeGroup;
  sex: Sex;
}

export interface SavedFood {
  id: string;
  name: string;
  energyKcal: number;
  proteinG: number;
  sodiumMg: number;
}

/** 즐겨찾은 식판. 저장할 때의 값을 함께 두어 나중에 달라진 것을 알린다. 나이대·성별은 넣지 않는다 */
export interface SavedTray {
  id: string;
  /** 저장한 날(YYYY-MM-DD)과 그때의 측정 주 */
  savedOn: string;
  weekStart: string;
  cup: { name: string; sodiumMg: number; energyKcal: number | null; listed: boolean };
  style: MealStyle;
  foods: Partial<Record<MealSlot, SavedFood>>;
}

export interface Records {
  recent: string[];
  reference: SavedReference | null;
  trays: SavedTray[];
  /** 기억하기로 한 먹는 방식. 고르지 않았으면 적지 않는다(전에 저장한 기록과 모양이 같다) */
  style?: MealStyle;
  /** 식판에서 본 메인 메뉴의 id, 최근 것이 앞. 먹은 기록이 아니다. 본 것이 없으면 적지 않는다 */
  seen?: string[];
}

export const EMPTY: Records = { recent: [], reference: null, trays: [] };
export const isEmpty = (r: Records) => !r.recent.length && !r.reference && !r.trays.length && !r.style && !r.seen?.length;

/** ok: 그대로 읽음 / repaired: 읽지 못한 일부를 뺌 / broken: 모두 읽지 못함 / newer: 더 새 버전이 적은 기록이라 건드리지 않음 */
export type ReadState = "ok" | "repaired" | "broken" | "newer";

const SLOTS = ["main", "base", "side"] as const;
const STYLES: MealStyle[] = ["cook", "simple", "buy"];
type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === "object" && x !== null && !Array.isArray(x);
const isText = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= 200;
const isAmount = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0;
const isDay = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

function readReference(x: unknown): SavedReference | null {
  if (!isObject(x) || !AGE_GROUPS.includes(x.age as AgeGroup) || (x.sex !== "male" && x.sex !== "female")) return null;
  return { age: x.age as AgeGroup, sex: x.sex };
}

function readFood(x: unknown): SavedFood | null {
  if (!isObject(x) || !isText(x.id) || !isText(x.name) || !isAmount(x.energyKcal) || !isAmount(x.proteinG) || !isAmount(x.sodiumMg)) return null;
  return { id: x.id, name: x.name, energyKcal: x.energyKcal, proteinG: x.proteinG, sodiumMg: x.sodiumMg };
}

function readTray(x: unknown): SavedTray | null {
  if (!isObject(x) || !isText(x.id) || !isDay(x.savedOn) || !isDay(x.weekStart) || !STYLES.includes(x.style as MealStyle)) return null;
  const { cup, foods } = x;
  if (!isObject(cup) || !isText(cup.name) || !isAmount(cup.sodiumMg) || !(cup.energyKcal === null || isAmount(cup.energyKcal)) || typeof cup.listed !== "boolean" || !isObject(foods)) return null;
  const read: SavedTray["foods"] = {};
  for (const slot of SLOTS) {
    if (foods[slot] === undefined) continue;
    const food = readFood(foods[slot]);
    if (!food) return null;
    read[slot] = food;
  }
  if (!read.main) return null;
  return { id: x.id, savedOn: x.savedOn, weekStart: x.weekStart, cup: { name: cup.name, sodiumMg: cup.sodiumMg, energyKcal: cup.energyKcal, listed: cup.listed }, style: x.style as MealStyle, foods: read };
}

export function readRecords(raw: string | null): { records: Records; state: ReadState } {
  if (raw === null) return { records: EMPTY, state: "ok" };
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return { records: EMPTY, state: "broken" };
  }
  if (!isObject(x) || typeof x.v !== "number") return { records: EMPTY, state: "broken" };
  if (x.v > VERSION) return { records: EMPTY, state: "newer" };
  let lost = false;
  const list = <T,>(value: unknown, read: (y: unknown) => T | null, keyOf: (t: T) => string, max: number): T[] => {
    if (!Array.isArray(value)) {
      lost ||= value !== undefined;
      return [];
    }
    const good = value.map(read).filter((t) => t !== null);
    lost ||= good.length < value.length;
    return [...new Map(good.map((t) => [keyOf(t), t])).values()].slice(0, max);
  };
  const recent = list(x.recent, (y) => (isText(y) ? y : null), (y) => y, MAX_RECENT);
  const trays = list(x.trays, readTray, (t) => t.id, MAX_TRAYS);
  const seen = list(x.seen, (y) => (isText(y) ? y : null), (y) => y, MAX_SEEN);
  const reference = readReference(x.reference);
  lost ||= Boolean(x.reference) && !reference;
  const style = STYLES.find((s) => s === x.style);
  lost ||= Boolean(x.style) && !style;
  return { records: { recent, reference, trays, ...(style && { style }), ...(seen.length > 0 && { seen }) }, state: lost ? "repaired" : "ok" };
}

export const writeRecords = (r: Records) => JSON.stringify({ v: VERSION, ...r });

/** 같은 컵은 한 번만, 가장 최근 것이 앞 */
export const addRecent = (r: Records, name: string): Records => ({ ...r, recent: [name, ...r.recent.filter((n) => n !== name)].slice(0, MAX_RECENT) });
/** 본 메인. 먹은 컵라면(recent)과 섞지 않는다 */
export const addSeen = (r: Records, id: string): Records => (r.seen?.[0] === id ? r : { ...r, seen: [id, ...(r.seen ?? []).filter((x) => x !== id)].slice(0, MAX_SEEN) });
/** 추천할 때 쓰는 순서: 오래된 것부터 */
export const seenBefore = (r: Records): string[] => [...(r.seen ?? [])].reverse();
export const dropSeen = (r: Records): Records => ({ ...r, seen: undefined });
export const dropRecent = (r: Records, name: string): Records => ({ ...r, recent: r.recent.filter((n) => n !== name) });
export const dropTray = (r: Records, id: string): Records => ({ ...r, trays: r.trays.filter((t) => t.id !== id) });

export const trayId = (cup: AppProduct, meal: Meal) => [cup.name, ...SLOTS.map((s) => meal[s]?.id ?? "")].join("|");

export function toTray(data: AppData, cup: AppProduct, style: MealStyle, meal: Meal, savedOn: string): SavedTray {
  const { sodiumMg, energyKcal } = cup.nutrition!.perPackage!;
  const food = (i: MealItem): SavedFood => ({ id: i.id, name: displayName(i.name), energyKcal: i.values.energyKcal!, proteinG: i.values.proteinG!, sodiumMg: i.values.sodiumMg! });
  return {
    id: trayId(cup, meal),
    savedOn,
    weekStart: data.weekStart,
    cup: { name: cup.name, sodiumMg: sodiumMg!, energyKcal, listed: data.ramen.includes(cup.id) },
    style,
    foods: Object.fromEntries(SLOTS.flatMap((s) => (meal[s] ? [[s, food(meal[s])]] : []))),
  };
}

/** 가득 차면 오래된 것을 몰래 지우지 않고 그대로 둔다 */
export const addTray = (r: Records, tray: SavedTray): Records => (r.trays.length >= MAX_TRAYS || r.trays.some((t) => t.id === tray.id) ? r : { ...r, trays: [tray, ...r.trays] });

export const findByName = (data: AppData, name: string): AppProduct | null => {
  const id = pickableCups(data).find((x) => data.products[x].name === name);
  return id ? data.products[id] : null;
};

const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const quote = (name: string) => `「${displayName(name)}」`;

export interface TrayCheck {
  /** 저장한 뒤 달라진 점. 비어 있으면 그대로다 */
  changes: string[];
  /** 지금 데이터로 그대로 다시 펼칠 수 있는 식판. 컵이나 메뉴가 없으면 null(다른 메뉴로 바꿔 채우지 않는다) */
  now: { cup: AppProduct; picks: Partial<Record<MealSlot, string>> } | null;
}

export function checkTray(data: AppData, tray: SavedTray): TrayCheck {
  const changes: string[] = [];
  const moved = (name: string, label: string, unit: string, before: number | null, after: number | null) => {
    if (before === null || after === null || Math.round(before) === Math.round(after)) return;
    changes.push(`${quote(name)} ${label} 값이 바뀌었어요: ${nf.format(before)}${unit} → ${nf.format(after)}${unit}`);
  };
  const cup = findByName(data, tray.cup.name);
  const values = cup?.nutrition?.perPackage;
  if (!cup) changes.push(`${quote(tray.cup.name)}${topicJosa(displayName(tray.cup.name))} 지금 자료에 없는 컵라면이에요.`);
  else {
    const listed = cupStatus(data, cup.id).kind === "now";
    if (tray.cup.listed && !listed) changes.push(`${quote(cup.name)}${topicJosa(displayName(cup.name))} 이번 주 AI 추천에는 나오지 않았어요.`);
    if (!tray.cup.listed && listed) changes.push(`${quote(cup.name)}${topicJosa(displayName(cup.name))} 이번 주 AI 추천에 나왔어요.`);
    if (values?.sodiumMg == null) changes.push(`${quote(cup.name)} 나트륨 값을 지금은 확인할 수 없어요.`);
    else {
      moved(cup.name, "나트륨", "mg", tray.cup.sodiumMg, values.sodiumMg);
      moved(cup.name, "열량", "kcal", tray.cup.energyKcal, values.energyKcal);
    }
  }
  const picks: Partial<Record<MealSlot, string>> = {};
  let whole = true;
  for (const slot of SLOTS) {
    const food = tray.foods[slot];
    if (!food) continue;
    const item = data.meal.items.find((i) => i.id === food.id && i.slot === slot && i.styles.includes(tray.style));
    if (!item) {
      whole = false;
      changes.push(`${quote(food.name)}${topicJosa(food.name)} 지금 뽑을 수 있는 메뉴에 없어요.`);
      continue;
    }
    picks[slot] = item.id;
    moved(food.name, "나트륨", "mg", food.sodiumMg, item.values.sodiumMg);
    moved(food.name, "열량", "kcal", food.energyKcal, item.values.energyKcal);
    moved(food.name, "단백질", "g", food.proteinG, item.values.proteinG);
  }
  return { changes, now: cup && values?.sodiumMg != null && whole ? { cup, picks } : null };
}

/** 저장할 때의 값으로 더한 한 끼(컵라면 제외) */
export function savedTotal(tray: SavedTray): ReturnType<typeof mealTotal> {
  const foods = SLOTS.flatMap((s) => tray.foods[s] ?? []);
  const sum = (k: "energyKcal" | "proteinG" | "sodiumMg") => foods.reduce((n, f) => n + f[k], 0);
  return { energyKcal: sum("energyKcal"), proteinG: sum("proteinG"), sodiumMg: sum("sodiumMg") };
}

/** 내가 고른 컵의 이번 주 소식. 이전 주와 견준 자료(data.news)가 있을 때만 변화를 적는다 */
export interface CupNews {
  cup: AppProduct | null;
  /** 이번 주에 확인된 변화. AI 답변 수의 변화에는 그 질문과 GenRank 이름이 붙는다 */
  changes: { text: string; source?: { question: string; name: string } }[];
}

export function cupNews(data: AppData, name: string): CupNews {
  const cup = findByName(data, name);
  const { news } = data;
  if (!cup || !news) return { cup, changes: [] };
  const changes: CupNews["changes"] = [];
  const list = news.cups.find((c) => c.name === cup.name);
  if (list?.cause === "genrank") changes.push({ text: list.change === "in" ? "이번 주 AI 추천에 새로 나왔어요." : "이번 주 AI 추천에는 나오지 않았어요." });
  const names = cup.genrank.map((g) => displayName(g.name));
  for (const a of news.answers.filter((x) => names.includes(x.name)))
    changes.push({ source: { question: a.question, name: a.name }, text: `「${data.questions[a.question]?.text ?? a.question}」에서 「${a.name}」${topicJosa(a.name) === "은" ? "을" : "를"} 추천한 AI 답변: ${a.total}개 중 ${a.before}개 → ${a.after}개` });
  const value = news.values.find((v) => v.cup && v.name === displayName(cup.name));
  if (value) {
    const { before, after } = value;
    const parts = [
      before.amount !== after.amount && `1개 ${before.amount} → ${after.amount}`,
      Math.round(before.sodiumMg) !== Math.round(after.sodiumMg) && `나트륨 ${nf.format(before.sodiumMg)}mg → ${nf.format(after.sodiumMg)}mg`,
      before.energyKcal !== null && after.energyKcal !== null && Math.round(before.energyKcal) !== Math.round(after.energyKcal) && `열량 ${nf.format(before.energyKcal)}kcal → ${nf.format(after.energyKcal)}kcal`,
    ].filter(Boolean);
    changes.push({ text: `식약처 영양값이 바뀌었어요${parts.length ? `: ${parts.join(", ")}` : "."}` });
  }
  return { cup, changes };
}
