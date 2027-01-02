import type { WeekNews } from "./news";

/** 화면용 데이터(scripts/build-app-data.ts가 만드는 src/data/app-data.json) 형식 */
export interface NutritionValues {
  energyKcal: number | null;
  proteinG: number | null;
  fatG: number | null;
  carbG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  cholesterolMg: number | null;
  satFatG: number | null;
  transFatG: number | null;
  fiberG: number | null;
}

/** 영양값이 나온 식약처 DB 항목 */
export interface DbSource {
  /** DB에 등록된 식품명 그대로 */
  name: string;
  /** 데이터수정일자 */
  updatedAt: string | null;
}

export interface ProductNutrition {
  foodCode: string;
  dbName: string;
  maker: string | null;
  category: string | null;
  /** 100g 또는 100mL 당 값 */
  per100: NutritionValues;
  unit: "g" | "mL";
  /** 한 개(포장) 무게·용량. 없으면 null */
  packageAmount: number | null;
  /** 한 개 기준 값. 무게가 없으면 null */
  perPackage: NutritionValues | null;
  updatedAt: string | null;
  rule: "single" | "identical-values" | "latest-update";
}

/** GenRank 제품(엔티티). slug는 API 응답 값 그대로(이름에서 만들지 않는다) */
export interface GenRankEntity {
  name: string;
  slug: string;
}

export interface ProductMention {
  /** 질문 */
  slug: string;
  answers: number;
  bestRank: number | null;
  /** 이 질문에서 answers개 답변에 나온 바로 그 GenRank 이름. 이름이 여럿 이어진 컵라면은 질문마다 다를 수 있다 */
  entity: GenRankEntity;
}

export interface AppProduct {
  id: string;
  name: string;
  /** 이 제품에 해당하는 GenRank 제품. 컵라면은 연결된 GenRank 제품 여러 개일 수 있다 */
  genrank: GenRankEntity[];
  mentions: ProductMention[];
  nutrition: ProductNutrition | null;
  linkStatus: string;
  /** 1단계 컵라면 목록 항목에만: 1개 90g 이상이면 큰컵 */
  cupSize?: "큰컵" | "작은컵";
  /** 이번 주에 추천되지 않은 컵라면(resting)에만: 마지막으로 추천된 측정 주 */
  lastRecommended?: string;
}

export type MealStyle = "cook" | "simple" | "buy";
export type MealSlot = "base" | "main" | "side";

/** 한 끼 자리에 들어가는 후보: GenRank 추천 제품(productId) 또는 식약처 레시피(recipe) */
export interface MealItem {
  id: string;
  name: string;
  slot: MealSlot;
  /** 밥까지 들어 있어 밥 자리를 함께 채움(도시락·볶음밥) */
  bowl: boolean;
  styles: MealStyle[];
  /** 제품은 1개, 레시피는 DB 제공 값 기준 */
  values: NutritionValues;
  /** 제품의 영양값이 나온 DB 항목. 레시피는 null */
  db: DbSource | null;
  /**
   * 몇 번에 먹는 양인지 확인되지 않은 이유. 확인할 것이 없으면 null.
   * package: 포장이 1회 섭취참고량(servingRef)의 2배 이상 / recipe: 재료가 여러 사람 몫인데 영양값이 몇 인분인지 DB에 없음
   */
  portion: { kind: "package"; servingRef: string } | { kind: "recipe"; servings: string } | null;
  /** 1개 양(예: "210g"). 레시피는 null */
  amount: string | null;
  /** GenRank가 추천한 제품. 레시피는 null */
  productId: string | null;
  /** AI가 이 메뉴가 아니라 시리즈·브랜드로 추천했을 때 그 이름 */
  series: string | null;
  recipe: { way: string; ingredients: string; steps: string[] } | null;
}

/** 직전 3주에는 없다가 이번 주 AI 답변에 처음 나온 메인 메뉴. 찾는 규칙은 src/lib/refresh/fresh.ts */
export interface FreshMenu {
  /** GenRank가 추천한 제품이나 시리즈 */
  productId: string;
  /** 그 제품에 이은 메인 메뉴(MealItem.id) */
  items: string[];
  /** 이번 주 답변 total개 중 answers개가 추천. 직전 3주의 답변 beforeTotal개에는 없었다 */
  evidence: { question: string; answers: number; total: number; beforeTotal: number }[];
}

export interface FreshMenus {
  weekStart: string;
  /** 견준 직전 3주의 첫 주와 마지막 주 */
  from: string;
  to: string;
  menus: FreshMenu[];
}

export interface AppData {
  weekStart: string;
  collectedAt: string;
  questions: Record<string, { text: string; answers: number; categories: string[] }>;
  /** AI 답변을 읽고 센 값(config/ai-insight.json). 이번 주에 센 것이 없으면 null */
  insight: { questions: string[]; answers: number; nextMealAnswers: number } | null;
  /** 저칼로리 라면 질문(config/discovery.json). 이번 주에 수집하지 않았으면 null. names: 추천된 GenRank 이름 수, linkedNames: 그중 컵 제품으로 이은 수 */
  lowCalorie: { slug: string; names: number; linkedNames: number } | null;
  ramen: string[];
  /** 컵 목록(config)에는 있지만 이번 주에는 추천되지 않은 컵. 첫 화면에서 이번 주 추천과 나눠 보여 준다(src/lib/plan/cups.ts). mentions는 비어 있다 */
  resting: string[];
  /** 브랜드 페이지(config/brands.json). slug와 추천 답변 수는 GenRank 값. mentions는 이 서비스가 쓰는 질문만 */
  brands: { name: string; slug: string; mentions: ProductMention[] }[];
  products: Record<string, AppProduct>;
  meal: { items: MealItem[] };
  /** 직전 측정 주와 달라진 점. 견줄 이전 주가 없으면 null */
  news: WeekNews | null;
  /** 이번 주 새 한 끼. 견줄 수 없거나 새 메뉴가 없으면 null(이 항목이 없던 때 만든 데이터에는 없다) */
  fresh?: FreshMenus | null;
}
