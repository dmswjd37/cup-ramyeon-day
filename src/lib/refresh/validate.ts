/** 새로 만든 화면 데이터가 공개해도 되는지 본다. errors가 하나라도 있으면 공개하지 않는다. 빈 값(null)은 오류가 아니다 */
import { lowCalorieFinding, sizePairs } from "../plan/discovery";
import type { AppData, NutritionValues } from "../plan/types";
import { freshErrors } from "./fresh";
import { newsErrors } from "./week";

/** 100g·100mL에 들어 있을 수 없는 값 */
export function impossiblePer100(v: NutritionValues): string | null {
  for (const [k, x] of Object.entries(v)) if (x !== null && (typeof x !== "number" || !Number.isFinite(x) || x < 0)) return `${k}=${x}`;
  if ((v.energyKcal ?? 0) > 905) return `열량 ${v.energyKcal}kcal`;
  if ((v.sodiumMg ?? 0) > 40_000) return `나트륨 ${v.sodiumMg}mg`;
  const macros = (v.carbG ?? 0) + (v.proteinG ?? 0) + (v.fatG ?? 0);
  if (macros > 105) return `탄수화물·단백질·지방 합 ${macros}g`;
  return null;
}

/** 직전 데이터보다 이 비율 아래로 줄면 수집이나 형식에 문제가 있는 것으로 본다 */
const MIN_KEPT = 0.5;

export function validateAppData(next: AppData, prior: AppData | null): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const bad = (cond: boolean, message: string) => cond && errors.push(message);

  const week = new Date(`${next.weekStart}T00:00:00Z`);
  bad(!/^\d{4}-\d{2}-\d{2}$/.test(next.weekStart) || Number.isNaN(week.getTime()) || week.getUTCDay() !== 0, `측정 주가 일요일 날짜가 아님: ${next.weekStart}`);
  bad(Number.isNaN(Date.parse(next.collectedAt)), "수집 시각이 없음");
  bad(Boolean(prior && next.weekStart < prior.weekStart), `지금 데이터(${prior?.weekStart})보다 오래된 주(${next.weekStart})`);

  const ids = [...next.ramen, ...next.resting];
  bad(new Set(ids).size !== ids.length, "컵라면이 중복됨");
  for (const id of ids) {
    const p = next.products[id];
    if (!p?.nutrition?.perPackage) {
      errors.push(`컵라면 영양값 없음: ${p?.name ?? id}`);
      continue;
    }
    const { perPackage: v, per100, foodCode, dbName, packageAmount } = p.nutrition;
    bad(!foodCode || !dbName || !packageAmount, `컵라면 식품코드·이름·무게 없음: ${p.name}`);
    bad(!v.sodiumMg || !v.energyKcal, `컵라면 나트륨·열량 없음: ${p.name}`);
    const wrong = impossiblePer100(per100);
    bad(wrong !== null, `있을 수 없는 영양값: ${p.name} ${wrong}`);
  }
  for (const id of next.ramen) bad(!next.products[id]?.mentions.length, `추천 기록 없는 컵라면이 이번 주 목록에 있음: ${id}`);
  for (const id of next.resting) bad(Boolean(next.products[id]?.mentions.length), `이번 주에 추천된 컵라면이 지난 추천으로 분류됨: ${id}`);

  for (const p of [...Object.values(next.products), ...next.brands.map((b) => ({ ...b, genrank: [b] }))])
    for (const m of p.mentions) {
      bad(!p.genrank.some((g) => g.slug === m.entity?.slug && g.name === m.entity.name), `추천 답변 수의 GenRank 출처가 이 제품에 이은 이름이 아님: ${p.name} → ${m.slug}`);
      const q = next.questions[m.slug];
      bad(!q, `없는 질문을 가리킴: ${p.name} → ${m.slug}`);
      bad(Boolean(q) && (m.answers < 1 || m.answers > q.answers), `추천 답변 수가 전체 답변 수와 맞지 않음: ${p.name} ${m.answers}/${q?.answers}`);
    }
  for (const [slug, q] of Object.entries(next.questions)) bad(!q.text || q.answers < 1, `질문 내용이나 답변이 없음: ${slug}`);

  const mealIds = next.meal.items.map((i) => i.id);
  bad(new Set(mealIds).size !== mealIds.length, "메뉴가 중복됨");
  for (const i of next.meal.items) {
    bad(i.values.energyKcal === null || i.values.proteinG === null || i.values.sodiumMg === null, `메뉴 영양값 없음: ${i.name}`);
    bad(Object.values(i.values).some((x) => x !== null && (typeof x !== "number" || !Number.isFinite(x) || x < 0)), `메뉴 영양값이 잘못됨: ${i.name}`);
    bad(Boolean(i.productId) && !next.products[i.productId!], `메뉴의 GenRank 제품이 없음: ${i.name}`);
    bad(!i.productId && !i.recipe, `메뉴의 출처가 없음: ${i.name}`);
  }
  for (const slot of ["base", "main", "side"] as const) bad(!next.meal.items.some((i) => i.slot === slot), `메뉴 자리가 비었음: ${slot}`);

  if (prior) {
    const counts: [string, number, number][] = [
      ["컵라면", next.ramen.length, prior.ramen.length],
      ["질문", Object.keys(next.questions).length, Object.keys(prior.questions).length],
      ["레시피", next.meal.items.filter((i) => i.recipe).length, prior.meal.items.filter((i) => i.recipe).length],
      ["메뉴 제품", next.meal.items.filter((i) => i.productId).length, prior.meal.items.filter((i) => i.productId).length],
    ];
    for (const [what, n, before] of counts) {
      bad(n < before * MIN_KEPT, `${what}이 ${before}개에서 ${n}개로 크게 줄었음`);
      if (n < before && n >= before * MIN_KEPT) warnings.push(`${what} ${before}개 → ${n}개`);
    }
    const kept = new Set(ids.map((id) => next.products[id]?.name));
    for (const id of [...prior.ramen, ...prior.resting]) if (!kept.has(prior.products[id].name)) warnings.push(`컵라면 페이지가 없어짐: ${prior.products[id].name}`);
  }
  if (next.news) errors.push(...newsErrors(next.news, next));
  if (next.fresh) errors.push(...freshErrors(next.fresh, next));
  if (errors.length === 0) {
    // 발견 결과도 새 데이터로 다시 계산되는지
    for (const p of sizePairs(next)) bad(![p.weight, p.sodium].every((x) => Number.isFinite(x) && x > 0), `큰컵·작은컵 비교를 계산할 수 없음: ${p.large.name}`);
    const low = lowCalorieFinding(next);
    bad(Boolean(low) && ![low!.energyMedian, low!.sodiumMedian].every(Number.isFinite), "저칼로리 질문 비교를 계산할 수 없음");
  }
  return { errors, warnings };
}
