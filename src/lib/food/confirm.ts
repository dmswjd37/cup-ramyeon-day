/**
 * 자동 연결(이름 같음) → 영양 정보 확정 규칙. 사용자 승인 2026-12-30:
 * 1) 후보가 1개면 그것을 쓴다.
 * 2) 후보가 여러 개라도 100g당 영양값 6개가 모두 같으면 같은 제품으로 보고 쓴다.
 * 3) 값이 다르면 가장 최근에 갱신된(UPDATE_DATE) 후보를 쓰고, 갱신 날짜를 함께 표시한다.
 * GenRank 이름에 제조사가 있으면(예: 농심 멸치칼국수) 제조사가 맞는 후보만 남긴 뒤 적용한다.
 * 한 봉지 무게(Z10500)는 포장마다 달라 쓰지 않고, 100g당 값만 쓴다.
 */
import type { FoodItem, NutrientKey } from "./nutrition";
import { splitMaker } from "./match";

export type ConfirmBasis = "single" | "identical-values" | "latest-update";

export interface ConfirmedNutrition {
  foodCode: string;
  dbName: string;
  maker: string | null;
  basis: string | null;
  nutrients: Record<NutrientKey, number | null>;
  updatedAt: string | null;
  rule: ConfirmBasis;
  /** 영양값이 같은 후보 중 가장 작은 판매 단위 무게(Z10500, 예: "137.000g"). 묶음 상품 무게를 피하려는 것 */
  packageWeightRaw: string | null;
  /** 같은 이름 후보 수(제조사로 거른 뒤) */
  candidateCount: number;
}

const MAKER_ALIASES: Record<string, string[]> = {
  CJ: ["씨제이", "CJ"],
  CJ제일제당: ["씨제이", "CJ"],
  비비고: ["씨제이", "CJ"],
  삼양식품: ["삼양"],
  롯데: ["롯데"],
  해태: ["해태"],
  // 대상(주)의 브랜드(2026-12-30 추가: 청정원 파스타 소스가 DB에 "대상(주)…공장"으로 등록)
  청정원: ["대상"],
  종가: ["대상"],
  종가집: ["대상"],
};

const RETAIL_BRANDS = new Set(["CU", "GS25", "GS", "세븐일레븐", "이마트24", "곰곰", "피코크", "노브랜드"]);

export function makerMatches(maker: string, dbMaker: string | null): boolean {
  if (!dbMaker) return false;
  const d = dbMaker.replace(/\s/g, "");
  return (MAKER_ALIASES[maker] ?? [maker]).some((a) => d.includes(a));
}

export function confirmNutrition(genrankName: string, items: FoodItem[]): ConfirmedNutrition | null {
  if (items.length === 0) return null;
  const { maker } = splitMaker(genrankName);
  let pool = items;
  if (maker) {
    const same = items.filter((i) => makerMatches(maker, i.maker));
    if (same.length) pool = same;
    // 유통사 PB(편의점·곰곰 등)는 DB에 제조 공장 이름으로 올라 있어 불일치가 정상이다.
    // 제조사 브랜드(농심·비비고 등)인데 맞는 후보가 하나도 없으면 다른 회사 제품일 수 있어 확정하지 않는다(예: 비비고 육개장 → 삼양 육개장 사발면).
    else if (!RETAIL_BRANDS.has(maker)) return null;
  }
  // 한쪽에 값이 없는 항목은 다르다고 보지 않는다(다시 받은 응답과 예전 캐시는 채워진 항목이 다르다)
  const sameValues = (a: FoodItem, b: FoodItem) =>
    (Object.keys(a.nutrients) as NutrientKey[]).every((k) => (a.nutrients[k] ?? null) === null || (b.nutrients[k] ?? null) === null || a.nutrients[k] === b.nutrients[k]);
  const sorted = [...pool].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || a.foodCode.localeCompare(b.foodCode));
  const pick = sorted[0];
  const rule: ConfirmBasis = pool.length === 1 ? "single" : pool.every((i) => sameValues(i, pick)) ? "identical-values" : "latest-update";
  // Z10500은 판매 단위 전체 무게다(2026-12-30 확인: 사천짜파게티 137g·548g(4개 묶음)이 따로 등록).
  const weights = pool
    .filter((i) => sameValues(i, pick))
    .map((i) => ({ raw: i.weightRaw, n: parseFloat(i.weightRaw ?? "") }))
    .filter((w) => Number.isFinite(w.n) && w.n > 0)
    .sort((a, b) => a.n - b.n);
  return { foodCode: pick.foodCode, dbName: pick.name, maker: pick.maker, basis: pick.basis, nutrients: pick.nutrients, updatedAt: pick.updatedAt, rule, candidateCount: pool.length, packageWeightRaw: weights[0]?.raw ?? null };
}
