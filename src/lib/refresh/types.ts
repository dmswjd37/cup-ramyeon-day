import type { AppData } from "../plan/types";
import type { WeekSummary } from "./week";

export type FailureKind =
  | "genrank-auth"
  | "genrank-quota"
  | "genrank-unavailable"
  | "genrank-invalid"
  | "question-missing"
  | "food-auth"
  | "food-quota"
  | "food-unavailable"
  | "food-invalid"
  | "invalid-data"
  | "tests"
  | "unexpected";

export const FAILURE_LABEL: Record<FailureKind, string> = {
  "genrank-auth": "GenRank 인증 실패",
  "genrank-quota": "GenRank 호출 한도 초과",
  "genrank-unavailable": "GenRank 요청 실패",
  "genrank-invalid": "GenRank 응답 형식이 바뀜",
  "question-missing": "GenRank 질문이 없어지거나 측정이 끝남",
  "food-auth": "식약처 API 인증 실패",
  "food-quota": "식약처 API 호출 한도 초과",
  "food-unavailable": "식약처 API 요청 실패",
  "food-invalid": "식약처 API 응답 형식이 바뀜",
  "invalid-data": "새 데이터 검증 실패",
  tests: "테스트 또는 빌드 실패",
  unexpected: "예상하지 못한 오류",
};

export class RefreshError extends Error {
  constructor(
    readonly kind: FailureKind,
    message: string,
  ) {
    super(message);
    this.name = "RefreshError";
  }
}

/** 화면에 보이는 갱신 상태(src/data/refresh-status.json). 추천·영양값은 app-data.json에만 둔다 */
export interface RefreshStatus {
  /** 공개 중인 데이터가 검증을 통과한 시각 */
  verifiedAt: string;
  /** 식약처 영양값을 마지막으로 조회한 시각 */
  foodCheckedAt: string;
  /** DB 값이 크게 바뀌거나 찾을 수 없어 사람이 확인할 때까지 전에 확인한 값을 쓰는 제품 */
  held: string[];
  recipesCheckedAt: string;
  /** 이번에 다시 확인하지 못해 전에 확인한 값을 쓰는 것 */
  stale: ("food" | "recipes")[];
  /** 새 자료를 가져오지 못한 것이 확인됐을 때만. 성공하면 null */
  failure: { at: string; kind: FailureKind } | null;
}

export interface CallCount {
  attempts: number;
  failed: number;
  max: number;
}
export type Calls = Record<"genrank" | "food" | "recipes", CallCount>;

/** 다음 갱신에 필요한 기록(data/refresh-log.json). 화면에는 쓰지 않는다 */
export interface RefreshLog {
  /** 식품코드 → 마지막으로 조회해 확인한 날 */
  foods: Record<string, string>;
  /** 찾지 못한 연결 → 마지막으로 찾아본 날. 매주 다시 부르지 않는다 */
  missing: Record<string, string>;
  /** 식품코드 → 전에 확인한 값을 그대로 두는 이유 */
  held: Record<string, { label: string; reason: string }>;
  /** 이미 본 GenRank 이름의 해시. 목록 자체는 공개하지 않는다 */
  seen: string[];
  /** 사람이 확인할 새 이름. 자동으로 넣지 않는다 */
  review: { week: string; name: string; slug: string; answers: number; reason: string; candidates: string[] }[];
  /** 지금 공개 중인 주와 그 전에 공개한 주의 요약. 다음 주와 견주는 데 쓴다 */
  current: WeekSummary | null;
  previous: WeekSummary | null;
  runs: { at: string; outcome: string; weekStart: string; calls: Calls }[];
}

export type Outcome =
  | { outcome: "updated"; data: AppData; status: RefreshStatus; log: RefreshLog; notes: string[] }
  | { outcome: "unchanged"; weekStart: string; notes: string[] }
  | { outcome: "not-ready"; reason: string; notes: string[] }
  | { outcome: "failed"; kind: FailureKind; message: string; notes: string[] };
