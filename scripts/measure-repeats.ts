/**
 * 본 메인을 기억할 때 같은 메인이 얼마나 덜 나오는지 실제 데이터로 잰다. 화면과 같은 함수(pickMeal)를 쓴다.
 * 한 사람이 같은 조건으로 10번 찾아와 첫 식판만 본다고 하고, 전(기억 없음)과 후(기억함)에 같은 난수를 쓴다.
 * 사용: npx tsx scripts/measure-repeats.ts  → reports/revisit-repeats.json
 */
import { writeFileSync } from "node:fs";
import app from "../src/data/app-data.json";
import { EMPTY, addSeen, seenBefore, type Records } from "../src/lib/keep/records";
import { dailyReference } from "../src/lib/nutrition/reference";
import { AGE_GROUPS } from "../src/lib/plan/kdri";
import { MEAL_STYLES, basicMeals, mealOptions, pickMeal, planMeals, type MealPlan } from "../src/lib/plan/meal";
import type { AppData, MealStyle } from "../src/lib/plan/types";

const data = app as unknown as AppData;
const VISITS = 10;
let state = 20261227;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
// 섞은 후보는 나눠 쓴다(사람마다 새로 섞으면 오래 걸린다)
const SHUFFLES = 400;
const shuffled = Object.fromEntries(MEAL_STYLES.map(({ key }) => [key, Array.from({ length: SHUFFLES }, () => mealOptions(data, key, random()))])) as Record<MealStyle, ReturnType<typeof mealOptions>[]>;

type Tally = { visits: number; last: number; last3: number; any: number; kinds: number; people: number; outside: number };
const empty = (): Tally => ({ visits: 0, last: 0, last3: 0, any: 0, kinds: 0, people: 0, outside: 0 });

function person(style: MealStyle, plan: MealPlan, remember: boolean, draws: number[], t: Tally) {
  let r: Records = EMPTY;
  const shown: string[] = [];
  for (const d of draws) {
    const meal = pickMeal(shuffled[style][d], plan, undefined, remember ? seenBefore(r) : [])!;
    const id = meal.main!.id;
    if (!plan.pool.get(id)?.has(`${meal.side!.id}|${meal.base?.id ?? ""}`)) t.outside++;
    if (shown.length) {
      t.visits++;
      if (shown.at(-1) === id) t.last++;
      if (shown.slice(-3).includes(id)) t.last3++;
      if (shown.includes(id)) t.any++;
    }
    shown.push(id);
    r = addSeen(r, id);
  }
  t.people++;
  t.kinds += new Set(shown).size;
}
const percent = (n: number, of: number) => Math.round((n / of) * 1000) / 10;
const report = (t: Tally) => ({ 지난번과같음: percent(t.last, t.visits), 최근3번안에있음: percent(t.last3, t.visits), 전에본것: percent(t.any, t.visits), 열번에본메인종류: Math.round((t.kinds / t.people) * 10) / 10, 추천후보밖: t.outside });

function compare(style: MealStyle, plans: MealPlan[], each: number) {
  const [before, after] = [empty(), empty()];
  for (const plan of plans)
    for (let i = 0; i < each; i++) {
      const draws = Array.from({ length: VISITS }, () => Math.floor(random() * SHUFFLES));
      person(style, plan, false, draws, before);
      person(style, plan, true, draws, after);
    }
  const sizes = plans.map((p) => p.pool.size).sort((a, b) => a - b);
  return { 조건수: plans.length, 사람수: before.people, 후보메인_최소_가운데_최대: [sizes[0], sizes[sizes.length >> 1], sizes[sizes.length - 1]], 후보메인하나뿐인조건: sizes.filter((n) => n === 1).length, 전: report(before), 후: report(after) };
}

const out: Record<string, unknown> = { 측정주: data.weekStart, 방문: VISITS, 기본추천: {}, 내기준: {} };
for (const { key, label } of MEAL_STYLES) {
  const options = mealOptions(data, key, 0);
  (out.기본추천 as Record<string, unknown>)[label] = compare(key, [basicMeals(options)], 2000);
  // 「조금 요리할래」는 조합이 많아 기존 테스트처럼 나트륨 기준이 다른 세 사람만 본다
  const people = AGE_GROUPS.flatMap((age) => (["female", "male"] as const).map((sex) => ({ age, sex }))).filter((p) => key !== "cook" || (p.sex === "female" && ["19-29", "65-74", "75+"].includes(p.age)));
  const plans = data.ramen.flatMap((id) => people.map((p) => planMeals(options, { eaten: data.products[id].nutrition!.perPackage!, reference: dailyReference(p.sex, p.age) })));
  (out.내기준 as Record<string, unknown>)[label] = compare(key, plans, 10);
}
writeFileSync("reports/revisit-repeats.json", `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 1));
