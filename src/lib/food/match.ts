/**
 * GenRank 제품 이름 ↔ 식약처 영양 DB 이름 맞추기.
 * 자동 판정은 사람 확인 전 단계다. 화면에서 "확인됨"으로 쓰는 것은 사람이 확인한 연결뿐이다(docs/03-engine.md).
 */
import type { FoodItem } from "./nutrition";

/** 제품이 아닌 이름(편의점·결제수단·앱·회사 전체). 2026-12-29 수집 결과에서 관찰한 것부터 */
const STORES = ["GS25", "CU", "세븐일레븐", "이마트24", "우리동네GS", "포켓CU", "이마트", "홈플러스", "롯데마트", "쿠팡", "마켓컬리", "컬리", "올리브영", "다이소", "코스트코", "트레이더스"];
const PAYMENTS = ["토스페이", "Naver Pay", "네이버페이", "카카오페이", "삼성페이", "페이코"];
const COMPANIES = ["농심", "오뚜기", "삼양", "삼양식품", "팔도", "풀무원", "하림", "CJ", "CJ제일제당", "비비고", "동원", "대상", "청정원", "롯데", "롯데웰푸드", "빙그레", "매일유업", "남양유업", "오리온", "해태", "크라운", "켈로그", "광동제약", "동아제약", "피코크", "노브랜드", "곰곰"];

export type NotProductReason = "store" | "payment" | "app" | "company";

export function notProductReason(name: string): NotProductReason | null {
  const n = name.trim();
  const bare = n.replace(/\s*\(.*\)\s*$/, "").trim();
  if (STORES.some((s) => s.toLowerCase() === bare.toLowerCase())) return "store";
  if (PAYMENTS.some((s) => s.toLowerCase() === bare.toLowerCase())) return "payment";
  if (/(앱|어플|애플리케이션)$/.test(bare)) return "app";
  if (COMPANIES.some((s) => s.toLowerCase() === bare.toLowerCase()) || /\((식품 )?(기업|회사|브랜드)\)$/.test(n)) return "company";
  return null;
}

/** 여러 제품을 묶은 이름(시리즈·세트·N종) */
export function isProductLine(name: string): boolean {
  return /(시리즈|라인업|제품군|세트|\d+\s*종|\d+\s*인분|\d+\s*봉|\d+\s*개입)/.test(name);
}

const MAKER_PREFIX = new RegExp(`^(${[...COMPANIES, "CU", "GS25", "GS", "세븐일레븐", "이마트24"].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\s*[-–]?\\s*`);

export function splitMaker(name: string): { maker: string | null; rest: string } {
  const m = name.match(MAKER_PREFIX);
  if (!m) return { maker: null, rest: name.trim() };
  const rest = name.slice(m[0].length).trim();
  return rest ? { maker: m[1], rest } : { maker: null, rest: name.trim() };
}

export const normalizeName = (s: string) =>
  s
    .replace(/\(.*?\)/g, "")
    .replace(/[\s·\-_,.×/'"!~&+]/g, "")
    .toLowerCase();

/** 조회어 후보: 원문(제조사 뺀 것) → 띄어쓰기 없앤 것 → 첫 낱말. 같은 것은 한 번만 */
export function queryVariants(name: string): string[] {
  const { rest } = splitMaker(name.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s*(시리즈|라인업|제품군)$/, "").trim());
  // 영양 DB는 %가 든 조회어에 "System Error"를 돌려준다(2026-12-29 확인). 기호는 공백으로 바꾼다
  const clean = rest.replace(/[%&#+?/\\]/g, " ").replace(/\s+/g, " ").trim();
  const out = [clean, clean.replace(/\s+/g, ""), clean.split(/\s+/)[0]];
  return [...new Set(out.filter((q) => q && q.length >= 2))];
}

export type MatchVerdict = "exact" | "candidates" | "none";

export interface MatchResult {
  verdict: MatchVerdict;
  /** exact면 이름이 같은 항목들, candidates면 포함 관계 항목들(최대 8) */
  items: FoodItem[];
  /** 제조사 접두어가 있고 DB 제조사와 맞는지. 편의점 PB는 DB에 제조 공장으로 올라 있어 false여도 틀렸다고 단정하지 않는다 */
  makerAgrees: boolean | null;
}

export function judge(name: string, found: FoodItem[]): MatchResult {
  const processed = found.filter((i) => i.group === "가공식품");
  const { maker, rest } = splitMaker(name.replace(/\s*\(.*?\)\s*/g, " ").trim());
  const target = normalizeName(rest);
  if (!target) return { verdict: "none", items: [], makerAgrees: null };
  // DB 이름에 제조사가 붙은 경우(예: "팔도 틈새라면 빨계떡")도 같은 이름으로 본다
  const full = normalizeName(name);
  const exact = processed.filter((i) => {
    const n = normalizeName(i.name);
    return n === target || n === full;
  });
  const close = processed.filter((i) => {
    const n = normalizeName(i.name);
    return n !== target && n !== full && (n.includes(target) || target.includes(n)) && Math.min(n.length, target.length) >= 2;
  });
  const items = exact.length ? exact : close.slice(0, 8);
  const verdict: MatchVerdict = exact.length ? "exact" : close.length ? "candidates" : "none";
  const makerAgrees = maker && items.length ? items.some((i) => (i.maker ?? "").replace(/\s/g, "").includes(maker.replace("삼양식품", "삼양").replace(/^CJ(제일제당)?$/, "씨제이").replace("비비고", "씨제이"))) : null;
  return { verdict, items, makerAgrees };
}
