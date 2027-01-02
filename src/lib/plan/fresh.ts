/**
 * 「이번 주 새 한 끼」를 지금 조건에서 차릴 수 있는 것만 고른다. 새 메뉴라고 해서 추천 조건을 풀지 않는다.
 * 기본 추천이면 기본 추천 후보에, 기준을 고른 사람이면 나트륨이 기준 이내인 추천 후보에 드는 메인만 남긴다.
 */
import { basicMeals, mealOptions, planMeals, type MealContext, type MealPlan } from "./meal";
import type { AppData, FreshMenu, MealItem, MealStyle } from "./types";

export interface FreshOffer {
  menu: FreshMenu;
  /** 차릴 때의 먹는 방식. 지금 방식으로 되면 지금 방식 */
  style: MealStyle;
  /** 이 방식의 추천 후보에 드는 메인 */
  mains: MealItem[];
  plan: MealPlan;
}

export function freshOffers(data: AppData, ctx: MealContext | null, now: MealStyle): FreshOffer[] {
  if (!data.fresh || data.fresh.weekStart !== data.weekStart) return [];
  const plans = new Map<MealStyle, MealPlan>();
  const planOf = (style: MealStyle) => {
    const options = mealOptions(data, style, 0);
    const plan = plans.get(style) ?? (ctx ? planMeals(options, ctx) : basicMeals(options));
    plans.set(style, plan);
    return plan;
  };
  const offers = data.fresh.menus.flatMap((menu) => {
    const items = menu.items.flatMap((id) => data.meal.items.find((i) => i.id === id) ?? []);
    const styles = [...new Set(items.flatMap((i) => i.styles))].sort((a, b) => Number(b === now) - Number(a === now));
    for (const style of styles) {
      const plan = planOf(style);
      const mains = ctx && !plan.within ? [] : items.filter((i) => i.styles.includes(style) && plan.pool.has(i.id));
      if (mains.length) return [{ menu, style, mains, plan }];
    }
    return [];
  });
  // 먹는 방식을 바꾸지 않아도 되는 것부터
  return offers.sort((a, b) => Number(b.style === now) - Number(a.style === now));
}
