/**
 * 「이번 주 새 한 끼」: 직전 3주에는 없다가 이번 주 AI 답변에 처음 나온 메인 메뉴를 GenRank의 최근 4주 집계로 찾는다.
 *
 * cells_4w에는 이번 주가 들어 있다(2026-12-27 주 질문 23개의 이번 주 언급 925건으로 확인, reports/revisit.md).
 * 그래서 4주 언급 수에서 이번 주 답변 수를 빼면 직전 3주의 언급 수다. 아래를 모두 만족할 때만 새 메뉴라고 한다.
 *  1) 질문의 4주가 이번 주로 끝나고, 모든 모델이 네 주 모두 한 번씩 답했다(QuestionSnapshot.even4w). 아니면 분모가 달라 견주지 않는다.
 *  2) 받은 모든 질문에서 이 이름의 직전 3주 언급이 0이다.
 *  3) 같은 제품으로 보이는 다른 이름도 직전 3주에 없다. GenRank는 표기가 다르면 다른 이름으로 세기 때문이다
 *     (예: 「코스트코 오뚜기 3분 카레 12개+짜장 6개」는 이번 주에 처음 나왔지만 「오뚜기 3분 짜장」은 전부터 나왔다).
 */
import { notProductReason } from "../food/match";
import type { WeeklySnapshot } from "../genrank/snapshot";
import type { AppData, FreshMenu, FreshMenus } from "../plan/types";

const DAY = 86_400_000;
export const weeksBefore = (week: string, n: number) => new Date(Date.parse(`${week}T00:00:00Z`) - n * 7 * DAY).toISOString().slice(0, 10);

/** 제품을 가리지 못하는 낱말과 수량 */
const GENERIC = /^(도시락|시리즈|라인업|제품군|세트|대용량|파우치|편의점|묶음|x|\d+(종|개|개입|입|팩|봉|인분|g|ml|kg|l)?)$/;
const tokens = (name: string) =>
  name
    .normalize("NFC")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t && !GENERIC.test(t));

/**
 * 같은 제품이나 그 시리즈로 보이는 이름인지. 확실하지 않으면 같은 것으로 본다(새 메뉴라고 잘못 말하는 것보다 빼는 쪽이 낫다).
 * 낱말 하나짜리 이름(브랜드)이 들어 있다는 것만으로는 같다고 하지 않는다.
 */
export function sameProduct(name: string, known: string): boolean {
  const [a, b] = [tokens(name), tokens(known)];
  if (!a.length || !b.length) return false;
  const within = (x: string[], y: string[]) => x.every((t) => y.includes(t)) || y.join("").includes(x.join(""));
  return within(a, b) || (b.length > 1 && within(b, a));
}

export function findFresh(data: AppData, snap: WeeklySnapshot): FreshMenus | null {
  const before = new Set<string>();
  const uneven = new Set<string>();
  for (const q of snap.questions)
    for (const p of q.products) {
      if (p.mentions4w > p.answersLatest) before.add(p.name);
      if (!q.even4w) uneven.add(p.name);
    }
  const known = [...before].filter((n) => !notProductReason(n));
  const isNew = (name: string) => !before.has(name) && !uneven.has(name) && !known.some((k) => sameProduct(name, k));

  const menus = new Map<string, FreshMenu>();
  for (const item of data.meal.items) {
    const source = item.slot === "main" && item.productId ? data.products[item.productId] : null;
    if (!source || !isNew(source.name) || known.some((k) => sameProduct(item.name, k))) continue;
    const evidence = source.mentions.map((m) => ({ question: m.slug, answers: m.answers, total: data.questions[m.slug].answers, beforeTotal: data.questions[m.slug].answers * 3 }));
    if (!evidence.length) continue;
    const menu = menus.get(source.id) ?? { productId: source.id, items: [], evidence };
    menu.items.push(item.id);
    menus.set(source.id, menu);
  }
  return menus.size ? { weekStart: snap.weekStart, from: weeksBefore(snap.weekStart, 3), to: weeksBefore(snap.weekStart, 1), menus: [...menus.values()] } : null;
}

/** 공개할 데이터와 맞는지 */
export function freshErrors(fresh: FreshMenus, data: AppData): string[] {
  const errors: string[] = [];
  const bad = (cond: boolean, message: string) => cond && errors.push(`이번 주 새 한 끼: ${message}`);
  bad(fresh.weekStart !== data.weekStart, `측정 주가 데이터와 다름 ${fresh.weekStart}`);
  bad(fresh.from !== weeksBefore(data.weekStart, 3) || fresh.to !== weeksBefore(data.weekStart, 1), `견준 기간이 직전 3주가 아님 ${fresh.from}~${fresh.to}`);
  bad(!fresh.menus.length, "메뉴가 없음");
  for (const m of fresh.menus) {
    const p = data.products[m.productId];
    bad(!p || !m.items.length || !m.evidence.length, `제품이나 근거가 없음 ${m.productId}`);
    for (const id of m.items) bad(!data.meal.items.some((i) => i.id === id && i.slot === "main" && i.productId === m.productId), `메인 메뉴가 아님 ${id}`);
    for (const e of m.evidence) {
      const mention = p?.mentions.find((x) => x.slug === e.question);
      bad(mention?.answers !== e.answers || data.questions[e.question]?.answers !== e.total || e.beforeTotal !== e.total * 3, `답변 수가 데이터와 다름 ${p?.name} ${e.question}`);
    }
  }
  return errors;
}
