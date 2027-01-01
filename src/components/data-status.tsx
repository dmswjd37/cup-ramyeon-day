/** 보여 주는 자료가 언제 것인지. 값은 자동 갱신이 남긴 기록(refresh-status.json)과 화면 데이터에서만 가져온다 */
import type { AppData } from "@/lib/plan/types";
import type { RefreshStatus } from "@/lib/refresh/types";
import { failureText, kst } from "@/lib/refresh/view";
import { DataOverdue } from "./data-overdue";

interface Props {
  data: AppData;
  status: RefreshStatus;
}

/** 새 자료를 가져오지 못한 것이 확인됐을 때만 나온다 */
export function DataFailure({ data, status }: Props) {
  if (!status.failure) return null;
  return (
    <p className="border-b-2 border-ink bg-sun-soft px-4 py-2 text-center text-sm leading-snug sm:py-3 sm:text-base sm:leading-normal" data-testid="data-failure">
      <strong>새로운 자료를 가져오지 못해 마지막으로 확인된 데이터를 표시하고 있어요.</strong>{" "}
      <span className="inline-block">마지막 성공: {kst(data.collectedAt)}</span>{" "}
      <span className="inline-block max-[359px]:hidden">계산과 추천은 그대로 쓸 수 있어요.</span>
    </p>
  );
}

export function DataStatus({ data, status }: Props) {
  const dates = [...Object.values(data.products).map((p) => p.nutrition?.updatedAt), ...data.meal.items.map((i) => i.db?.updatedAt)].filter((d): d is string => Boolean(d)).sort();
  const rows: [string, string][] = [
    [
      "갱신 상태",
      status.failure
        ? `${kst(status.failure.at)}에 새 자료를 확인하다 실패(${failureText(status.failure.kind)}). 계산과 추천은 그대로 쓸 수 있고, 다음 확인 때 자동으로 다시 시도해요`
        : status.stale.length
          ? "새 추천은 받았고, 일부 자료는 전에 확인한 값을 쓰고 있어요"
          : "마지막 갱신이 정상으로 끝났어요",
    ],
    ["GenRank 측정 주", `${data.weekStart} 주`],
    ["GenRank 자료를 받은 때", kst(data.collectedAt)],
    ["식약처 영양값을 조회한 때", `${kst(status.foodCheckedAt)}${status.stale.includes("food") ? " (이번에는 다시 확인하지 못함)" : ""}`],
    ["식약처 DB의 수정일", `제품마다 다름, 가장 최근 ${dates.at(-1) ?? "정보 없음"}`],
    ["레시피를 확인한 때", `${kst(status.recipesCheckedAt)}${status.stale.includes("recipes") ? " (이번에는 다시 확인하지 못함)" : ""}`],
    ["전체 데이터 검증을 통과한 때", kst(status.verifiedAt)],
  ];
  return (
    <div className="space-y-1" data-testid="data-status" data-collected-at={data.collectedAt} data-failure={status.failure?.kind}>
      <DataOverdue weekStart={status.failure ? "9999-12-26" : data.weekStart} />
      <details>
        <summary className="cursor-pointer font-bold">자료 기준: GenRank {data.weekStart} 주, {kst(data.collectedAt)}에 받음</summary>
        <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
          {rows.map(([k, v]) => (
            <div key={k} className="sm:contents">
              <dt className="font-bold">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {status.held.length > 0 && <p className="mt-2">DB 값이 바뀌어 확인하고 있는 제품: {status.held.join(", ")}. 확인이 끝날 때까지 전에 확인한 값을 보여 드려요.</p>}
      </details>
    </div>
  );
}
