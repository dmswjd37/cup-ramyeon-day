"use client";

import { useSyncExternalStore } from "react";
import { isOverdue, isWaiting } from "@/lib/refresh/view";

const never = () => () => {};

/** 다음 주 자료가 왜 없는지 알 수 없을 때. 실패로 단정하지 않는다. 페이지는 미리 만들어 두므로 날짜는 브라우저에서 견준다 */
export function DataOverdue({ weekStart }: { weekStart: string }) {
  const overdue = useSyncExternalStore(never, () => isOverdue(weekStart, Date.now()), () => false);
  const waiting = useSyncExternalStore(never, () => isWaiting(weekStart, Date.now()), () => false);
  if (waiting)
    return (
      <p data-testid="data-waiting">
        다음 주 자료가 나오기를 기다리고 있어요. 그때까지 {weekStart} 주 자료를 보여 드리고, 나오면 자동으로 바꿔요.
      </p>
    );
  if (!overdue) return null;
  return (
    <p className="font-bold text-ink" data-testid="data-overdue">
      다음 주 자료가 나왔는지 아직 확인되지 않았어요. {weekStart} 주 자료를 보여 드리고 있어요.
    </p>
  );
}
