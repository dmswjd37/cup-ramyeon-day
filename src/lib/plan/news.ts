/** 직전 측정 주와 달라진 점. 비교는 갱신할 때 한 번 하고(src/lib/refresh/week.ts), 화면은 여기 적힌 것만 보여 준다 */

/**
 * 왜 달라졌는지.
 * genrank: 같은 질문의 AI 답변에 이름이 새로 나오거나 나오지 않음 / scope: 이 서비스가 잇는 제품·보는 질문을 바꿈 / nutrition: 추천은 그대로인데 식약처 영양값을 확인했거나 쓸 수 없게 됨
 */
export type NewsCause = "genrank" | "scope" | "nutrition";

export interface ListChange {
  name: string;
  change: "in" | "out";
  cause: NewsCause;
}

export interface ItemValues {
  foodCode: string;
  amount: string;
  sodiumMg: number;
  energyKcal: number | null;
}

export interface SizeHeadline {
  /** AI가 추천한 이름과 그 이름에 이은 두 컵 */
  name: string;
  large: string;
  small: string;
  style: string;
  /** 나트륨 기준 이내로 맞출 수 있는 메뉴 수(19~29세 여성 기준) */
  largeMenus: number;
  smallMenus: number;
}

export interface WeekNews {
  weekStart: string;
  /** 견준 주. 수집하지 못한 주가 있으면 바로 앞 주가 아닐 수 있다 */
  previousWeek: string;
  cups: ListChange[];
  /** source: 메뉴를 이은 GenRank 이름. 레시피는 null */
  menus: (ListChange & { source: string | null })[];
  /** 레시피 DB에서 더해지거나 빠진 레시피 수 */
  recipes: { in: number; out: number };
  /** 같은 질문, 같은 답변 수에서 추천한 답변 수가 달라진 GenRank 이름 */
  answers: { name: string; question: string; total: number; before: number; after: number }[];
  /** 같은 식품코드의 식약처 값이 달라진 것 */
  values: { name: string; cup: boolean; before: ItemValues; after: ItemValues }[];
  /** 첫 화면의 큰컵·작은컵 발견이 달라졌으면 앞뒤 */
  size: { before: SizeHeadline | null; after: SizeHeadline | null } | null;
  /** 저칼로리 질문에서 나온 컵 중 열량은 적은 쪽, 나트륨은 많은 쪽인 것이 달라졌으면 */
  low: { in: string[]; out: string[] } | null;
}

export const hasNews = (n: WeekNews) => n.cups.length + n.menus.length + n.recipes.in + n.recipes.out + n.answers.length + n.values.length > 0 || n.size !== null || n.low !== null;

export const causeOf = <T extends ListChange>(list: T[], change: ListChange["change"], cause: NewsCause) => list.filter((x) => x.change === change && x.cause === cause);

/** 한 이름(시리즈)에 이은 메뉴가 여럿이면 묶는다 */
export function menuGroups(list: WeekNews["menus"]): { title: string; names: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const m of list) groups.set(m.source ?? m.name, [...(groups.get(m.source ?? m.name) ?? []), m.name]);
  return [...groups].map(([source, names]) => ({ title: names.length > 1 ? `${source} 메뉴 ${names.length}개` : names[0], names }));
}

/** 접어 둔 한 줄. 가장 먼저 볼 만한 것 하나만 적는다 */
export function newsHeadline(n: WeekNews): string {
  const some = (names: string[], unit: string) => (names.length > 2 ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}${unit}` : names.join(", "));
  const cups = (change: "in" | "out", cause: NewsCause) => causeOf(n.cups, change, cause).map((c) => c.name);
  if (cups("in", "genrank").length) return `새로 추천된 컵라면: ${some(cups("in", "genrank"), "종")}`;
  const menus = menuGroups(causeOf(n.menus, "in", "genrank")).map((g) => g.title);
  if (menus.length) return `새로 추천된 다음 끼니: ${some(menus, "가지")}`;
  const added = [...cups("in", "scope"), ...cups("in", "nutrition")];
  if (added.length) return `목록에 더한 컵라면: ${some(added, "종")}`;
  if (cups("out", "genrank").length) return `이번에 추천에 나오지 않은 컵라면: ${some(cups("out", "genrank"), "종")}`;
  if (n.size) return "큰컵과 작은컵 비교가 달라졌어요";
  if (n.values.length) return `식약처 값이 바뀐 제품: ${some(n.values.map((v) => v.name), "개")}`;
  if (n.answers.length) return `추천한 답변 수가 달라진 이름: ${some([...new Set(n.answers.map((a) => a.name))], "개")}`;
  return "다음 끼니 메뉴가 달라졌어요";
}
