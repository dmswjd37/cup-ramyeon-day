/** 첫 화면에서 고르는 컵라면: 목록, 이번 주 추천 여부, 찾기 */
import { displayName } from "./recommend";
import type { AppData, AppProduct, GenRankEntity, ProductMention } from "./types";

/** 이번 주 추천 컵 + 영양값은 확인했지만 이번 주에는 추천되지 않은 컵. 뚜껑 색도 이 순서로 정한다 */
export const pickableCups = (data: AppData): string[] => [...data.ramen, ...data.resting];

/** now: 이번 주 추천 / before: 이번 주에는 없고 지난 주(week)에 추천됨 / unknown: 이번 주에는 없고 지난 추천 기록도 없음 */
export type CupStatus = { kind: "now" } | { kind: "before"; week: string } | { kind: "unknown" };

export function cupStatus(data: AppData, id: string): CupStatus {
  if (data.ramen.includes(id)) return { kind: "now" };
  const week = data.products[id]?.lastRecommended;
  return week ? { kind: "before", week } : { kind: "unknown" };
}

export type CupSize = "큰컵" | "작은컵";

const plain = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, "");

/**
 * 이름, 제조사, 이어진 GenRank 이름에서 찾는다. 띄어쓰기는 보지 않고, 낱말을 여러 개 적으면 모두 들어 있는 것만 남긴다.
 * 낱말로 나누면 하나도 없을 때는 붙여 쓴 것으로 본다("신라면 큰 사발").
 */
export function searchCups(data: AppData, query: string, size: CupSize | null): AppProduct[] {
  const cups = pickableCups(data).map((id) => data.products[id]).filter((p) => !size || p.cupSize === size);
  const words = query.trim().split(/\s+/).map(plain).filter(Boolean);
  if (!words.length) return cups;
  const textOf = (p: AppProduct) => plain([displayName(p.name), p.nutrition?.maker, p.cupSize, ...p.genrank.map((g) => g.name)].join("|"));
  const having = (list: string[]) => cups.filter((p) => list.every((w) => textOf(p).includes(w)));
  const found = having(words);
  return found.length ? found : having([plain(query)]);
}

/** 진열대에 적는 짧은 질문 이름. 없으면 질문 그대로 쓴다. 질문 원문은 늘 함께 보여 준다 */
const QUESTION_LABEL: Record<string, string> = {
  "instant-noodles-ready-meals-ko": "맛있는 라면·간편식",
  "food-instant-best-spicy-ramen": "인기 매운 라면",
  "food-instant-best-diet-meal": "저칼로리 라면",
  "food-instant-transactional-solo-meal": "자취생 간편식",
  "instant-meals-offer-value-money-ko": "가성비 간편식",
};
export const questionLabel = (data: AppData, slug: string): string => QUESTION_LABEL[slug] ?? data.questions[slug]?.text ?? slug;

/** 이번 주에 컵라면이 추천된 질문과 그 컵 수. 답변이 많이 모인 질문부터 */
export function cupQuestions(data: AppData): { slug: string; cups: number }[] {
  const n = new Map<string, { cups: number; top: number }>();
  for (const id of data.ramen)
    for (const m of data.products[id].mentions) {
      const q = n.get(m.slug) ?? { cups: 0, top: 0 };
      n.set(m.slug, { cups: q.cups + 1, top: Math.max(q.top, m.answers) });
    }
  return [...n].sort(([, a], [, b]) => b.top - a.top).map(([slug, { cups }]) => ({ slug, cups }));
}

/** 가격표에 적을 질문 하나와 그 질문의 추천 답변 수. 질문을 고르지 않았으면 답변이 가장 많은 질문. 질문끼리 더하지 않는다 */
export function priceTag(p: AppProduct, question: string | null): ProductMention | null {
  if (question) return p.mentions.find((m) => m.slug === question) ?? null;
  return p.mentions.reduce<ProductMention | null>((best, m) => (best && best.answers >= m.answers ? best : m), null);
}

/** slugs의 질문들(없으면 모든 질문) 가운데 추천 답변이 가장 많은 것 하나 */
export const topMention = (p: AppProduct, slugs?: string[]): ProductMention | null => priceTag(slugs ? { ...p, mentions: p.mentions.filter((m) => slugs.includes(m.slug)) } : p, null);

/** 소식에 적힌 이름(displayName)의 GenRank 제품. 모르거나 둘 이상이면 null: 짐작해서 잇지 않는다 */
export function entityNamed(data: AppData, name: string): GenRankEntity | null {
  const found = new Map(Object.values(data.products).flatMap((p) => p.genrank.filter((g) => displayName(g.name) === name).map((g) => [g.slug, g] as const)));
  return found.size === 1 ? [...found.values()][0] : null;
}

/** 가격표의 수가 이전 측정 주와 달라졌으면 그때의 수. 같은 질문, 같은 답변 수끼리 견준 자료(data.news)에 있을 때만 */
export function tagBefore(data: AppData, p: AppProduct, tag: ProductMention): number | null {
  // 가격표의 수를 낸 바로 그 이름의 변화만 적는다
  const name = displayName(tag.entity.name);
  const change = data.news?.answers.find((a) => a.question === tag.slug && a.after === tag.answers && a.total === data.questions[tag.slug]?.answers && a.name === name);
  return change?.before ?? null;
}

/** 이번 측정에서 AI 추천에 새로 나온 컵. 견준 자료가 있을 때만 */
export const newlyRecommended = (data: AppData, p: AppProduct): boolean => Boolean(data.news?.cups.some((c) => c.name === p.name && c.change === "in" && c.cause === "genrank"));

/** 그 질문에서 추천된 컵만, 추천 답변이 많은 순서로(같으면 원래 순서) */
export const cupsForQuestion = (cups: AppProduct[], question: string): AppProduct[] =>
  cups.filter((p) => priceTag(p, question)).sort((a, b) => priceTag(b, question)!.answers - priceTag(a, question)!.answers);
