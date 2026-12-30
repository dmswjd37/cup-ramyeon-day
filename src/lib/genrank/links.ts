/**
 * GenRank.com 공개 페이지 링크. 주소 형식은 GenRank API 응답의 출처(citations) URL에서 확인한 것만 쓴다
 * (2026-12-27 주 응답: /ko-kr/q/{질문 slug}, /ko-kr/e/{제품 slug}, /ko-kr/c/{카테고리 키}).
 * slug는 API가 준 값 그대로 넣는다. 이름으로 slug를 지어내지 않는다.
 */
export const GENRANK_SITE = "https://www.genrank.com/ko-kr";

export const genrankQuestionUrl = (slug: string) => `${GENRANK_SITE}/q/${encodeURIComponent(slug)}`;
export const genrankEntityUrl = (slug: string) => `${GENRANK_SITE}/e/${encodeURIComponent(slug)}`;
export const genrankCategoryUrl = (key: string) => `${GENRANK_SITE}/c/${encodeURIComponent(key)}`;

/** 카테고리 키 → 화면 이름 (GenRank 키를 짧게 풀어 쓴 것) */
export const CATEGORY_LABEL: Record<string, string> = {
  "products-food-instant": "라면·간편식",
  "products-food-breakfast": "아침 식사",
  "products-food-dairy": "유제품",
  "products-food-energy-drinks": "에너지 음료",
  "products-food-frozen": "냉동식품",
  "products-food-snacks": "과자·간식",
  "products-food-softdrinks": "음료",
  "products-health-sports-nutrition": "운동 영양",
};
