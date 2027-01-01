/**
 * 개별 페이지 목록. 모두 화면 데이터(app-data.json)에서 만든다. 데이터를 다시 만들면 페이지와 sitemap도 함께 바뀐다.
 * 주소에는 측정 주, 순위, 식품코드처럼 바뀌는 값을 넣지 않는다.
 *  - 컵라면: 우리가 붙인 컵 이름(config/cup-ramen.json의 label)
 *  - 브랜드·제품군, 질문, 카테고리: GenRank API가 준 slug·키 그대로
 */
import { CATEGORY_LABEL } from "@/lib/genrank/links";
import { lowCalorieFinding, sizePairs, type SizePair } from "@/lib/plan/discovery";
import { pickableCups } from "@/lib/plan/cups";
import type { AppData, AppProduct, GenRankEntity, MealItem, ProductMention } from "@/lib/plan/types";

export const cupSlug = (p: { name: string }) => p.name.normalize("NFC").replace(/\s+/g, "-");

/** 주소에서 온 값. 한글은 %EB…로 들어올 수 있고, 맥에서 복사한 주소는 자모가 나뉘어 있을 수 있다 */
export function readSlug(raw: string): string {
  try {
    return decodeURIComponent(raw).normalize("NFC");
  } catch {
    return raw;
  }
}

export const pagePath = {
  cups: () => "/ramen",
  cup: (p: { name: string }) => `/ramen/${encodeURIComponent(cupSlug(p))}`,
  brand: (slug: string) => `/brands/${encodeURIComponent(slug)}`,
  question: (slug: string) => `/questions/${encodeURIComponent(slug)}`,
  category: (key: string) => `/categories/${encodeURIComponent(key)}`,
};

/** 첫 화면을 이 컵이 골라진 상태로 여는 주소. # 뒤는 서버로 전송되지 않아 접속 기록에 남지 않는다 */
export const startWithCup = (p: { name: string }) => `/#cup=${encodeURIComponent(cupSlug(p))}`;

export function cupFromHash(data: AppData, hash: string): { id: string | null } | null {
  const raw = /^#cup=(.+)$/.exec(hash)?.[1];
  if (!raw) return null;
  const slug = readSlug(raw);
  return { id: pickableCups(data).find((id) => cupSlug(data.products[id]) === slug) ?? null };
}

/** 이번 주 목록의 컵 + 이번 주에는 추천되지 않은 컵(주소를 유지하려고 남긴다) */
export const cupsWithPage = (data: AppData): AppProduct[] => pickableCups(data).map((id) => data.products[id]);

export const findCup = (data: AppData, slug: string) => cupsWithPage(data).find((p) => cupSlug(p) === readSlug(slug)) ?? null;

/** 큰컵·작은컵 짝. 이번 주에 추천되지 않은 컵도 넣어 페이지 주소를 유지한다 */
export const pagePairs = (data: AppData): SizePair[] => sizePairs({ ...data, ramen: [...data.ramen, ...data.resting] });

export interface BrandPage {
  slug: string;
  name: string;
  /** brand: GenRank의 브랜드 이름, family: 큰컵·작은컵이 함께 이어진 제품군 이름 */
  kind: "brand" | "family";
  names: GenRankEntity[];
  mentions: ProductMention[];
  cups: { cup: AppProduct; basis: "maker" | "name" }[];
  menus: MealItem[];
  pair: SizePair | null;
}

export function brandPages(data: AppData): BrandPage[] {
  const brands = data.brands.map((b): BrandPage => {
    const named = (p: AppProduct) => p.genrank.some((g) => g.name.startsWith(`${b.name} `));
    return {
      slug: b.slug,
      name: b.name,
      kind: "brand",
      names: [{ name: b.name, slug: b.slug }],
      mentions: b.mentions,
      // 제조사는 식약처 DB 값으로 확인한다. 다른 회사가 만든 제품은 GenRank 이름에 브랜드가 적힌 것만
      cups: cupsWithPage(data).flatMap((cup): BrandPage["cups"] => {
        return cup.nutrition?.maker?.includes(b.name) ? [{ cup, basis: "maker" }] : named(cup) ? [{ cup, basis: "name" }] : [];
      }),
      menus: data.meal.items.filter((i) => i.productId && named(data.products[i.productId])),
      pair: null,
    };
  });
  const families = pagePairs(data).map((pair): BrandPage => ({
    slug: pair.names[0].slug,
    name: pair.names[0].name,
    kind: "family",
    names: pair.names,
    mentions: pair.large.mentions,
    cups: [pair.large, pair.small].map((cup) => ({ cup, basis: "name" as const })),
    menus: [],
    pair,
  }));
  return [...brands.filter((b) => b.cups.length), ...families];
}

export const findBrand = (data: AppData, slug: string) => brandPages(data).find((b) => b.slug === readSlug(slug)) ?? null;

/** 질문·카테고리에서 영양값까지 이어진 것: 컵라면과 다음 끼니 메뉴 */
export interface Linked {
  cups: AppProduct[];
  menus: MealItem[];
}

const mentioned = (p: AppProduct, slugs: string[]) => p.mentions.some((m) => slugs.includes(m.slug));

export const linkedTo = (data: AppData, slugs: string[]): Linked => ({
  cups: data.ramen.map((id) => data.products[id]).filter((p) => mentioned(p, slugs)),
  menus: data.meal.items.filter((i) => i.productId && mentioned(data.products[i.productId], slugs)),
});

export interface QuestionPage extends Linked {
  slug: string;
  text: string;
  answers: number;
  categories: string[];
}

/** 영양값이 하나도 이어지지 않은 질문은 페이지를 만들지 않는다 */
export const questionPages = (data: AppData): QuestionPage[] =>
  Object.entries(data.questions).flatMap(([slug, q]) => {
    const linked = linkedTo(data, [slug]);
    return linked.cups.length + linked.menus.length ? [{ slug, ...q, ...linked }] : [];
  });

export const findQuestion = (data: AppData, slug: string) => questionPages(data).find((q) => q.slug === readSlug(slug)) ?? null;

export interface CategoryPage extends Linked {
  key: string;
  label: string;
  questions: QuestionPage[];
}

/** 화면 이름을 확인해 넣은 카테고리만 페이지를 만든다. 새 카테고리는 갱신 기록에 남는다 */
export function categoryPages(data: AppData): CategoryPage[] {
  const questions = questionPages(data);
  return [...new Set(questions.flatMap((q) => q.categories))].filter((key) => CATEGORY_LABEL[key]).map((key) => {
    const qs = questions.filter((q) => q.categories.includes(key));
    return { key, label: CATEGORY_LABEL[key], questions: qs, ...linkedTo(data, qs.map((q) => q.slug)) };
  });
}

export const findCategory = (data: AppData, key: string) => categoryPages(data).find((c) => c.key === readSlug(key)) ?? null;

/** sitemap에 넣는 주소 전체 */
export const allPaths = (data: AppData): string[] => [
  "/",
  pagePath.cups(),
  ...cupsWithPage(data).map(pagePath.cup),
  ...brandPages(data).map((b) => pagePath.brand(b.slug)),
  ...questionPages(data).map((q) => pagePath.question(q.slug)),
  ...categoryPages(data).map((c) => pagePath.category(c.key)),
];

export interface Spread {
  what: "컵라면" | "메뉴";
  count: number;
  low: { name: string; sodiumMg: number };
  high: { name: string; sodiumMg: number };
}

/** 이어진 제품의 1개 나트륨이 가장 적은 것과 많은 것. 값이 없는 것은 뺀다. 컵라면이 둘 이상이면 컵라면끼리, 아니면 메뉴끼리 견준다 */
export function sodiumSpread({ cups, menus }: Linked): Spread | null {
  const of = (what: Spread["what"], list: { name: string; sodiumMg: number | null | undefined }[]): Spread | null => {
    const known = list.flatMap((x) => (x.sodiumMg == null ? [] : [{ name: x.name, sodiumMg: x.sodiumMg }])).sort((a, b) => a.sodiumMg - b.sodiumMg);
    return known.length > 1 ? { what, count: known.length, low: known[0], high: known[known.length - 1] } : null;
  };
  return of("컵라면", cups.map((p) => ({ name: p.name, sodiumMg: p.nutrition?.perPackage?.sodiumMg }))) ?? of("메뉴", menus.map((i) => ({ name: i.name, sodiumMg: i.values.sodiumMg })));
}

/** 이 질문이 저칼로리 질문이면 그 결과(2차 발견) */
export const lowCalorieOf = (data: AppData, slug: string) => {
  const low = lowCalorieFinding(data);
  return low?.slug === slug ? low : null;
};
