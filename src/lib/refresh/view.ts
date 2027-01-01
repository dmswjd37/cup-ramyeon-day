/** 갱신 상태를 화면 문장으로. 서버와 브라우저에서 함께 쓴다 */
import type { FailureKind } from "./types";

const DAY = 86_400_000;
/** 새 주가 시작되고 이만큼 지나도 자료가 그대로면 확인할 수 없는 상태로 본다(측정과 다시 시도하는 시간을 둔다) */
const GRACE_DAYS = 3;

const format = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const kst = (iso: string) => format.format(new Date(iso));

/** 갱신이 어디에서 멈췄는지. 키·주소·오류 원문 같은 내부 내용은 넣지 않는다 */
export function failureText(kind: FailureKind): string {
  if (kind === "genrank-quota") return "GenRank를 부를 수 있는 횟수를 넘었어요";
  if (kind === "food-quota") return "식약처 자료를 부를 수 있는 횟수를 넘었어요";
  if (kind.startsWith("genrank-") || kind === "question-missing") return "GenRank 추천을 받지 못했어요";
  if (kind.startsWith("food-")) return "식약처 영양값을 받지 못했어요";
  if (kind === "invalid-data" || kind === "tests") return "새 자료가 검증을 통과하지 못했어요";
  return "새 자료를 확인하다 멈췄어요";
}

/** 다음 측정 주가 시작됐지만 자료가 나올 때까지 기다리는 사흘. 오류가 아니다 */
export const isWaiting = (weekStart: string, nowMs: number) => nowMs >= Date.parse(`${weekStart}T00:00:00+09:00`) + 7 * DAY && !isOverdue(weekStart, nowMs);

/** 측정 주는 일요일 00:00(한국 시간)에 시작한다 */
export const isOverdue = (weekStart: string, nowMs: number) => nowMs >= Date.parse(`${weekStart}T00:00:00+09:00`) + (7 + GRACE_DAYS) * DAY;
