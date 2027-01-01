/**
 * GenRank API v2 서버 전용 클라이언트.
 * - 키는 Authorization 헤더로만 보낸다. URL·로그·오류 메시지에 넣지 않는다.
 * - 실제 응답 헤더 X-Ratelimit-Limit/Remaining/Reset(관측: 분당 10회)을 따른다.
 * - 실측 한도(2026-12-28): 분당 10회, 계정당 하루 100회(00:00 KST 초기화), 월 1000회.
 *   하루·월 한도 소진(429 QUOTA_EXCEEDED, X-Quota-Remaining: 0)은 재시도해도 같은 결과이므로 즉시 멈춘다.
 * - 401/403은 재시도하지 않고, 분당 한도 429는 Retry-After 또는 Reset 시각까지 기다린 뒤 제한 횟수만 재시도한다.
 * - 5xx와 시간 초과는 지수 백오프로 제한 횟수만 재시도한다.
 */
import { z } from "zod";
import {
  apiErrorSchema,
  batchResultsResponseSchema,
  categoryQuestionsResponseSchema,
  entityDetailResponseSchema,
  questionResultsResponseSchema,
  type BatchResultsResponse,
  type CategoryQuestionsResponse,
  type EntityDetailResponse,
  type QuestionResultsResponse,
} from "./schema";

export const GENRANK_API_BASE = "https://www.genrank.com/api/v2";

export type GenRankErrorKind =
  | "config"
  | "auth"
  | "not-found"
  | "rate-limited"
  | "quota-exceeded"
  | "budget-exhausted"
  | "unavailable"
  | "timeout"
  | "network"
  | "http"
  | "invalid-response";

export class GenRankError extends Error {
  constructor(
    readonly kind: GenRankErrorKind,
    message: string,
    readonly details: { status?: number; path?: string; code?: string; retryAfterSeconds?: number } = {},
  ) {
    super(message);
    this.name = "GenRankError";
  }
}

export interface RawResponse {
  path: string;
  status: number;
  body: unknown;
  fetchedAt: string;
}

export interface GenRankClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  timeoutMs?: number;
  maxRetries?: number;
  /** 호출 사이 최소 간격(ms). 한도를 다 쓰기 전에도 몰아서 호출하지 않는다. */
  minIntervalMs?: number;
  /** 원본 응답 보관용 콜백(비공개 저장소에 쓴다). */
  onRaw?: (raw: RawResponse) => void;
  onLog?: (message: string) => void;
  /** 이번 실행에서 보낼 최대 호출 수(재시도 포함). 넘기면 budget-exhausted. */
  maxCalls?: number;
  /** 하루 남은 호출 수가 이 값 이하로 알려지면 더 보내지 않는다(다른 작업·재실행 여유분). */
  reserveDaily?: number;
  /** 월 남은 호출 수가 이 값 이하로 알려지면 더 보내지 않는다. */
  reserveMonthly?: number;
}

const MAX_WAIT_MS = 70_000;

export class GenRankClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly minIntervalMs: number;
  private rate: { remaining: number | null; resetAtMs: number | null } = { remaining: null, resetAtMs: null };
  /** 마지막 응답에서 읽은 하루·월 남은 호출 수(헤더가 없으면 null) */
  quota: { dayRemaining: number | null; dayLimit: number | null; monthRemaining: number | null; monthLimit: number | null } = {
    dayRemaining: null,
    dayLimit: null,
    monthRemaining: null,
    monthLimit: null,
  };
  private lastCallAt = Number.NEGATIVE_INFINITY;
  callCount = 0;

  constructor(private readonly opts: GenRankClientOptions) {
    if (!opts.apiKey) throw new GenRankError("config", "GENRANK_API_KEY가 비어 있습니다.");
    this.baseUrl = opts.baseUrl ?? GENRANK_API_BASE;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = opts.now ?? Date.now;
    this.timeoutMs = opts.timeoutMs ?? 30_000;
    this.maxRetries = opts.maxRetries ?? 3;
    this.minIntervalMs = opts.minIntervalMs ?? 1_000;
  }

  /** 카테고리 목록(응답 형식은 문서로 고정하지 않았으므로 검증 없이 돌려준다) */
  listCategories(language = "ko"): Promise<unknown> {
    return this.request(`/categories?${new URLSearchParams({ language })}`, z.unknown());
  }

  getCategoryQuestions(categoryKey: string, language = "ko"): Promise<CategoryQuestionsResponse> {
    const q = new URLSearchParams({ language });
    return this.request(`/categories/${encodeURIComponent(categoryKey)}/questions?${q}`, categoryQuestionsResponseSchema);
  }

  getQuestionResults(slug: string, opts: { language?: string; week?: string } = {}): Promise<QuestionResultsResponse> {
    const q = new URLSearchParams({ language: opts.language ?? "ko" });
    if (opts.week) q.set("week", opts.week);
    return this.request(`/questions/${encodeURIComponent(slug)}/results?${q}`, questionResultsResponseSchema);
  }

  /** 최신 완료 주 결과 일괄 조회. 실제 응답 확인: results / missing / unchanged. 최대 50개. */
  /**
   * 최신 완료 주 일괄 조회. updatedSince를 주면 그 이후 새로 측정되지 않은 질문은
   * results 대신 unchanged에 들어온다(공식 문서) → 호출 측은 기존 캐시를 유지한다.
   */
  getBatchResults(slugs: string[], language = "ko", opts: { updatedSince?: string } = {}): Promise<BatchResultsResponse> {
    if (slugs.length === 0 || slugs.length > 50) {
      throw new GenRankError("config", `일괄 조회는 1~50개 질문만 가능합니다 (요청 ${slugs.length}개).`);
    }
    const q = new URLSearchParams({ slugs: slugs.join(","), language });
    if (opts.updatedSince) q.set("updated_since", opts.updatedSince);
    return this.request(`/questions/results?${q}`, batchResultsResponseSchema);
  }

  getEntity(id: string, language = "ko"): Promise<EntityDetailResponse> {
    const q = new URLSearchParams({ language });
    return this.request(`/entities/${encodeURIComponent(id)}?${q}`, entityDetailResponseSchema);
  }

  private log(message: string) {
    this.opts.onLog?.(message);
  }

  private async waitForSlot(): Promise<void> {
    const now = this.now();
    if (this.rate.remaining !== null && this.rate.remaining <= 0 && this.rate.resetAtMs !== null && this.rate.resetAtMs > now) {
      const wait = Math.min(MAX_WAIT_MS, this.rate.resetAtMs - now + 500);
      this.log(`호출 한도 소진: ${Math.ceil(wait / 1000)}초 대기`);
      await this.sleep(wait);
    }
    const sinceLast = this.now() - this.lastCallAt;
    if (sinceLast < this.minIntervalMs) await this.sleep(this.minIntervalMs - sinceLast);
  }

  private updateRate(headers: Headers) {
    const num = (name: string) => {
      const v = headers.get(name);
      return v !== null && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : null;
    };
    const remaining = num("x-ratelimit-remaining");
    const reset = num("x-ratelimit-reset");
    if (remaining !== null) this.rate.remaining = remaining;
    if (reset !== null) this.rate.resetAtMs = reset * 1000;
    this.quota = {
      dayRemaining: num("x-quota-remaining") ?? this.quota.dayRemaining,
      dayLimit: num("x-quota-limit") ?? this.quota.dayLimit,
      monthRemaining: num("x-quota-month-remaining") ?? this.quota.monthRemaining,
      monthLimit: num("x-quota-month-limit") ?? this.quota.monthLimit,
    };
  }

  private retryAfterMs(headers: Headers, attempt: number): number {
    const retryAfter = headers.get("retry-after");
    if (retryAfter && !Number.isNaN(Number(retryAfter))) return Math.min(MAX_WAIT_MS, Number(retryAfter) * 1000);
    if (this.rate.resetAtMs !== null && this.rate.resetAtMs > this.now()) {
      return Math.min(MAX_WAIT_MS, this.rate.resetAtMs - this.now() + 500);
    }
    return Math.min(MAX_WAIT_MS, 2 ** attempt * 5_000);
  }

  /** 호출 전 예산 확인. 호출 수 상한과 하루·월 여유분을 지킨다. */
  private assertBudget(path: string) {
    const { maxCalls, reserveDaily = 0, reserveMonthly = 0 } = this.opts;
    if (maxCalls !== undefined && this.callCount >= maxCalls) {
      throw new GenRankError("budget-exhausted", `이번 실행의 호출 예산(${maxCalls}회)을 모두 사용했습니다.`, { path });
    }
    if (this.quota.dayRemaining !== null && this.quota.dayRemaining <= reserveDaily) {
      throw new GenRankError("budget-exhausted", `하루 남은 호출 ${this.quota.dayRemaining}회가 여유분 ${reserveDaily}회 이하라 멈춥니다.`, { path });
    }
    if (this.quota.monthRemaining !== null && this.quota.monthRemaining <= reserveMonthly) {
      throw new GenRankError("budget-exhausted", `월 남은 호출 ${this.quota.monthRemaining}회가 여유분 ${reserveMonthly}회 이하라 멈춥니다.`, { path });
    }
  }

  private async request<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
    if (this.quota.dayRemaining === 0) {
      throw new GenRankError("quota-exceeded", "오늘 GenRank 호출 한도를 모두 사용했습니다. 00:00 KST 이후 다시 실행하세요.", { path });
    }
    this.assertBudget(path);
    for (let attempt = 0; ; attempt++) {
      await this.waitForSlot();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let res: Response;
      let text: string;
      this.lastCallAt = this.now();
      this.callCount++;
      try {
        res = await this.fetchImpl(this.baseUrl + path, {
          headers: {
            Authorization: `Bearer ${this.opts.apiKey}`,
            Accept: "application/json",
            "User-Agent": "cup-ramyeon-day/0.1",
          },
          signal: controller.signal,
        });
        // 머리글만 오고 본문이 멈추는 일도 있어, 본문을 다 받을 때까지 시간을 잰다
        text = await res.text();
      } catch (err) {
        clearTimeout(timer);
        const isTimeout = err instanceof Error && err.name === "AbortError";
        if (attempt < this.maxRetries) {
          this.log(`${isTimeout ? "시간 초과" : "네트워크 오류"}, 재시도 ${attempt + 1}/${this.maxRetries}: ${path}`);
          await this.sleep(2 ** attempt * 1_000);
          continue;
        }
        throw new GenRankError(
          isTimeout ? "timeout" : "network",
          isTimeout ? `GenRank 응답 시간 초과 (${this.timeoutMs}ms)` : "GenRank에 연결하지 못했습니다.",
          { path },
        );
      }
      clearTimeout(timer);
      this.updateRate(res.headers);

      let body: unknown = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = null;
      }
      this.opts.onRaw?.({ path, status: res.status, body, fetchedAt: new Date(this.now()).toISOString() });

      if (res.ok) {
        if (body === null) throw new GenRankError("invalid-response", "GenRank 응답이 JSON이 아닙니다.", { status: res.status, path });
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
          const where = parsed.error.issues
            .slice(0, 5)
            .map((i) => i.path.join("."))
            .join(", ");
          throw new GenRankError("invalid-response", `GenRank 응답 형식이 예상과 다릅니다: ${where}`, { status: res.status, path });
        }
        return parsed.data;
      }

      const apiError = apiErrorSchema.safeParse(body);
      const code = apiError.success ? apiError.data.code : undefined;
      const serverMessage = apiError.success ? apiError.data.error : "";

      if (res.status === 401 || res.status === 403) {
        throw new GenRankError("auth", `GenRank 인증 실패(${res.status}). API 키와 권한을 확인하세요.`, { status: res.status, path, code });
      }
      if (res.status === 404) {
        throw new GenRankError("not-found", `GenRank에서 찾을 수 없습니다: ${serverMessage}`, { status: 404, path, code });
      }
      if (res.status === 429) {
        const retryAfterSeconds = Number(res.headers.get("retry-after") ?? NaN);
        const quotaGone = code === "QUOTA_EXCEEDED" || this.quota.dayRemaining === 0 || this.quota.monthRemaining === 0;
        if (quotaGone || retryAfterSeconds * 1000 > MAX_WAIT_MS) {
          this.quota.dayRemaining = 0;
          throw new GenRankError(
            "quota-exceeded",
            `GenRank 하루 또는 월 호출 한도를 모두 사용했습니다(남은 월 한도 ${this.quota.monthRemaining ?? "알 수 없음"}). 00:00 KST 이후 다시 실행하세요.`,
            { status: 429, path, code, retryAfterSeconds: Number.isNaN(retryAfterSeconds) ? undefined : retryAfterSeconds },
          );
        }
        if (attempt < this.maxRetries) {
          const wait = this.retryAfterMs(res.headers, attempt);
          this.log(`호출 한도 초과(429): ${Math.ceil(wait / 1000)}초 후 재시도 ${attempt + 1}/${this.maxRetries}`);
          await this.sleep(wait);
          continue;
        }
        throw new GenRankError("rate-limited", "GenRank 호출 한도를 초과했습니다. 잠시 후 다시 시도하세요.", { status: 429, path, code });
      }
      if (res.status >= 500) {
        if (attempt < this.maxRetries) {
          this.log(`GenRank 서버 오류(${res.status}), 재시도 ${attempt + 1}/${this.maxRetries}`);
          await this.sleep(2 ** attempt * 2_000);
          continue;
        }
        throw new GenRankError("unavailable", `GenRank 서버를 일시적으로 사용할 수 없습니다(${res.status}).`, { status: res.status, path, code });
      }
      throw new GenRankError("http", `GenRank 요청 실패(${res.status}) ${serverMessage}`.trim(), { status: res.status, path, code });
    }
  }
}

/** 서버 환경변수에서 클라이언트 생성. 키가 없으면 config 오류(실호출을 하지 않는다). */
export function createGenRankClientFromEnv(extra: Omit<GenRankClientOptions, "apiKey"> = {}): GenRankClient {
  const apiKey = process.env.GENRANK_API_KEY?.trim();
  if (!apiKey) {
    throw new GenRankError(
      "config",
      "GENRANK_API_KEY가 설정되지 않았습니다. https://www.genrank.com/data 에서 키를 발급받아 .env.local에 GENRANK_API_KEY=... 형태로 넣으세요.",
    );
  }
  return new GenRankClient({ ...extra, apiKey });
}
