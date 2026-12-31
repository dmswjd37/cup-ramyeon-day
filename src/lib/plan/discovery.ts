/**
 * GenRank 추천과 식약처 영양값을 이어야만 보이는 사실. 숫자는 저장하지 않고 화면 데이터에서 매번 계산한다.
 *  1) 같은 GenRank 이름에 이어진 큰컵과 작은컵(sizePairs), 컵에 따라 달라지는 다음 끼니 메뉴 수(menuCounts)
 *  2) 저칼로리 질문에서 추천된 이름의 컵 가운데 열량은 적은 쪽인데 나트륨은 많은 쪽인 컵(lowCalorieFinding)
 * 값이 없는 제품은 0으로 보지 않고 뺀다.
 */
import { MEAL_STYLES, countWithin, leftSodium, mealOptions, type MealContext } from "./meal";
import type { AppData, AppProduct, GenRankEntity, MealStyle } from "./types";

/** 이름에 컵 크기나 무게가 적혀 있으면 AI가 규격까지 고른 추천일 수 있어 짝에서 뺀다("컵누들"은 제품명이라 남긴다) */
const SIZE_IN_NAME = /큰\s*컵|작은\s*컵|소컵|큰\s*사발|\d\s*(g|ml)\b/i;

export interface SizePair {
  large: AppProduct;
  small: AppProduct;
  /** 두 컵에 함께 이어진 GenRank 이름 */
  names: GenRankEntity[];
  /** 작은컵 ÷ 큰컵(1개 기준) */
  weight: number;
  sodium: number;
  energy: number | null;
}

const per = (p: AppProduct) => p.nutrition?.perPackage ?? null;
const cupsOf = (data: AppData) => data.ramen.flatMap((id) => data.products[id] ?? []);

export function sizePairs(data: AppData): SizePair[] {
  const cups = cupsOf(data);
  return cups.flatMap((large) =>
    cups.flatMap((small) => {
      if (large.cupSize !== "큰컵" || small.cupSize !== "작은컵") return [];
      const names = large.genrank.filter((g) => !SIZE_IN_NAME.test(g.name) && small.genrank.some((s) => s.slug === g.slug));
      const [l, s] = [per(large), per(small)];
      const [lw, sw] = [large.nutrition?.packageAmount, small.nutrition?.packageAmount];
      if (!names.length || !lw || !sw || !l?.sodiumMg || s?.sodiumMg == null) return [];
      return [{ large, small, names, weight: sw / lw, sodium: s.sodiumMg / l.sodiumMg, energy: l.energyKcal && s.energyKcal !== null ? s.energyKcal / l.energyKcal : null }];
    }),
  );
}

export const pairOf = (pairs: SizePair[], id: string) => pairs.find((p) => p.large.id === id || p.small.id === id) ?? null;

export interface MenuCount {
  style: MealStyle;
  label: string;
  /** 곁들임(과 밥)을 더해도 라면과 합친 나트륨이 참고 기준 이내인 한 끼를 하나라도 만들 수 있는 메인 메뉴 수. 조합 수가 아니다 */
  within: number;
  /** 그 방식의 메인 메뉴 수 */
  total: number;
}

export function menuCounts(data: AppData, cup: AppProduct, reference: MealContext["reference"]): MenuCount[] | null {
  const eaten = per(cup);
  if (eaten?.sodiumMg == null) return null;
  const left = leftSodium({ eaten, reference });
  return MEAL_STYLES.map((s) => {
    const options = mealOptions(data, s.key, 0);
    return { style: s.key, label: s.label, within: countWithin(options, left), total: options.main.length };
  });
}

/** 두 컵의 메뉴 수 차이가 가장 큰 방식 */
export function widestGap(a: MenuCount[], b: MenuCount[]) {
  return a.map((x, i) => ({ label: x.label, a: x.within, b: b[i].within, total: x.total })).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b))[0];
}

/** 처음에 견줄 컵: 같은 이름의 다른 크기, 없으면 이번 주 추천 답변이 가장 많은 다른 컵(data.ramen 순서) */
export function defaultCompareId(data: AppData, pairs: SizePair[], id: string): string | null {
  const pair = pairOf(pairs, id);
  if (pair) return pair.large.id === id ? pair.small.id : pair.large.id;
  return data.ramen.find((r) => r !== id) ?? null;
}

const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

export interface LowCalorieFinding {
  slug: string;
  cups: AppProduct[];
  /** 열량은 목록 중간값보다 적은데 나트륨은 중간값보다 많은 컵 */
  reversed: AppProduct[];
  energyMedian: number;
  sodiumMedian: number;
  /** 중간값을 낸 컵 수 */
  listed: number;
  /** 이 질문에서 추천된 GenRank 이름 수와 그중 컵 제품으로 이어진 수 */
  names: number;
  linkedNames: number;
}

export function lowCalorieFinding(data: AppData): LowCalorieFinding | null {
  const q = data.lowCalorie;
  if (!q) return null;
  const known = cupsOf(data).filter((p) => per(p)?.energyKcal != null && per(p)?.sodiumMg != null);
  const cups = known.filter((p) => p.mentions.some((m) => m.slug === q.slug));
  if (!cups.length) return null;
  const energyMedian = median(known.map((p) => per(p)!.energyKcal!));
  const sodiumMedian = median(known.map((p) => per(p)!.sodiumMg!));
  const reversed = cups.filter((p) => per(p)!.energyKcal! < energyMedian && per(p)!.sodiumMg! > sodiumMedian);
  return { slug: q.slug, cups, reversed, energyMedian, sodiumMedian, listed: known.length, names: q.names, linkedNames: q.linkedNames };
}
