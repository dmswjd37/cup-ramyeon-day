/** 첫 화면에서 고르는 컵라면: 목록, 이번 주 추천 여부, 찾기 */
import { displayName } from "./recommend";
import type { AppData, AppProduct } from "./types";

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
