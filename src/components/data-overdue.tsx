"use client";

import { useSyncExternalStore } from "react";
import { isOverdue } from "@/lib/refresh/view";

const never = () => () => {};

/** 다음 주 자료가 왜 없는지 알 수 없을 때. 실패로 단정하지 않는다. 페이지는 미리 만들어 두므로 날짜는 브라우저에서 견준다 */
export function DataOverdue({ weekStart }: { weekStart: string }) {
  const overdue = useSyncExternalStore(never, () => isOverdue(weekStart, Date.now()), () => false);
  if (!overdue) return null;
  return (
    <p className="font-bold text-ink" data-testid="data-overdue">
      다음 주 자료가 나왔는지 아직 확인되지 않았어요. {weekStart} 주 자료를 보여 드리고 있어요.
    </p>
  );
}
