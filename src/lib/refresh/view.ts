/** 갱신 상태를 화면 문장으로. 서버와 브라우저에서 함께 쓴다 */
const DAY = 86_400_000;
/** 새 주가 시작되고 이만큼 지나도 자료가 그대로면 확인할 수 없는 상태로 본다(측정과 다시 시도하는 시간을 둔다) */
const GRACE_DAYS = 3;

const format = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const kst = (iso: string) => format.format(new Date(iso));

/** 측정 주는 일요일 00:00(한국 시간)에 시작한다 */
export const isOverdue = (weekStart: string, nowMs: number) => nowMs >= Date.parse(`${weekStart}T00:00:00+09:00`) + (7 + GRACE_DAYS) * DAY;
