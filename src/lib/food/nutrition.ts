/**
 * 식약처 식품영양성분DB정보 (공공데이터포털 15127578) 호출과 응답 정리.
 * 항목 뜻과 단위는 공공데이터포털의 공식 응답 명세에서 확인했다(https://www.data.go.kr/data/15127578/openapi.do, 2026-12-31).
 * SERVING_SIZE = 영양성분함량기준량, Z10500 = 식품중량, UPDATE_DATE = 데이터수정일자.
 */
import { z } from "zod";

export const NUTRITION_ENDPOINT = "https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03";

/** 공식 응답 명세의 항목 번호. 단위는 이름 끝(Kcal·G·Mg)과 같다 */
export const NUTRIENT_FIELDS = {
  energyKcal: "AMT_NUM1",
  proteinG: "AMT_NUM3",
  fatG: "AMT_NUM4",
  carbG: "AMT_NUM6",
  sugarG: "AMT_NUM7",
  fiberG: "AMT_NUM8",
  sodiumMg: "AMT_NUM13",
  cholesterolMg: "AMT_NUM23",
  satFatG: "AMT_NUM24",
  transFatG: "AMT_NUM25",
} as const;
export type NutrientKey = keyof typeof NUTRIENT_FIELDS;

const itemSchema = z
  .object({
    FOOD_CD: z.string(),
    FOOD_NM_KR: z.string(),
    DB_GRP_NM: z.string().nullable().optional(),
    DB_CLASS_NM: z.string().nullable().optional(),
    FOOD_CAT1_NM: z.string().nullable().optional(),
    MAKER_NM: z.string().nullable().optional(),
    SERVING_SIZE: z.string().nullable().optional(),
    Z10500: z.string().nullable().optional(),
    UPDATE_DATE: z.string().nullable().optional(),
    RESEARCH_YMD: z.string().nullable().optional(),
    ITEM_REPORT_NO: z.string().nullable().optional(),
    NUTRI_AMOUNT_SERVING: z.string().nullable().optional(),
  })
  .passthrough();

export const nutritionResponseSchema = z.object({
  header: z.object({ resultCode: z.string(), resultMsg: z.string() }),
  body: z
    .object({
      totalCount: z.number().optional(),
      items: z.array(itemSchema).nullable().optional(),
    })
    .optional(),
});

export interface FoodItem {
  foodCode: string;
  name: string;
  group: string | null;
  dbClass: string | null;
  category: string | null;
  maker: string | null;
  /** 영양값 기준량 (예: "100g") */
  basis: string | null;
  /** Z10500(식품중량) 원문 */
  weightRaw: string | null;
  /** basis 기준 값. 빈 칸은 null(= 정보 없음) */
  nutrients: Record<NutrientKey, number | null>;
  updatedAt: string | null;
  /** NUTRI_AMOUNT_SERVING(1회 섭취참고량) 원문. 예전 캐시에는 없다 */
  servingRef?: string | null;
  /** 품목제조보고번호: 같은 이름의 다른 제품과 구분 */
  reportNo?: string | null;
}

export function toNumber(v: unknown): number | null {
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function toFoodItem(raw: z.infer<typeof itemSchema>): FoodItem {
  const r = raw as Record<string, unknown>;
  const nutrients = Object.fromEntries(Object.entries(NUTRIENT_FIELDS).map(([k, f]) => [k, toNumber(r[f])])) as Record<NutrientKey, number | null>;
  return {
    foodCode: raw.FOOD_CD,
    name: raw.FOOD_NM_KR,
    group: raw.DB_GRP_NM ?? null,
    dbClass: raw.DB_CLASS_NM ?? null,
    category: raw.FOOD_CAT1_NM ?? null,
    maker: raw.MAKER_NM ?? null,
    basis: raw.SERVING_SIZE ?? null,
    weightRaw: raw.Z10500 ?? null,
    nutrients,
    updatedAt: raw.UPDATE_DATE ?? null,
    servingRef: raw.NUTRI_AMOUNT_SERVING?.trim() || null,
    reportNo: raw.ITEM_REPORT_NO?.trim() || null,
  };
}

export class NutritionApiError extends Error {
  constructor(
    readonly kind: "quota" | "auth" | "http" | "invalid",
    message: string,
  ) {
    super(message);
  }
}

/** 서비스키는 URL에만 넣고 로그·오류 메시지에는 넣지 않는다 */
export async function searchFoods(serviceKey: string, name: string, fetchImpl: typeof fetch = fetch): Promise<FoodItem[]> {
  const key = serviceKey.includes("%") ? serviceKey : encodeURIComponent(serviceKey);
  const url = `${NUTRITION_ENDPOINT}?serviceKey=${key}&pageNo=1&numOfRows=100&type=json&FOOD_NM_KR=${encodeURIComponent(name)}`;
  const res = await fetchImpl(url);
  const text = await res.text();
  if (/LIMITED_NUMBER_OF_SERVICE_REQUESTS/.test(text)) throw new NutritionApiError("quota", "영양 DB 하루 호출 한도를 넘었습니다.");
  if (/SERVICE_KEY_IS_NOT_REGISTERED|SERVICE_ACCESS_DENIED|UNREGISTERED_IP/.test(text)) throw new NutritionApiError("auth", "영양 DB 인증에 실패했습니다(활용신청·키 확인).");
  if (!res.ok) throw new NutritionApiError("http", `영양 DB 요청 실패(${res.status})`);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new NutritionApiError("invalid", "영양 DB 응답이 JSON이 아닙니다.");
  }
  const parsed = nutritionResponseSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new NutritionApiError("invalid", `영양 DB 응답 형식이 예상과 다릅니다(조회어 "${name}", ${issue?.path.join(".")}: ${issue?.message}).`);
  }
  if (parsed.data.header.resultCode !== "00") throw new NutritionApiError("http", `영양 DB 오류: ${parsed.data.header.resultMsg}`);
  return (parsed.data.body?.items ?? []).map(toFoodItem);
}
