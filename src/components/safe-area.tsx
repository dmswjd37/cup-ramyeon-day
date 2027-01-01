"use client";

/** 한 구역이 그려지지 않아도 나머지 화면은 그대로 쓰게 한다. 오류 내용(메시지·위치)은 화면에 적지 않는다 */
import { catchError, type ErrorInfo } from "next/error";
import { useEffect, useRef, useState, type ReactNode } from "react";

interface Notice {
  /** 무엇을 못 보여 주는지 */
  title: string;
  /** 계속 쓸 수 있는 것과 다음에 할 일 */
  children: ReactNode;
}

export const RETRY_BUTTON = "min-h-11 rounded-xl bg-ramen px-5 py-2.5 font-black text-on-ramen shadow-[0_4px_0_var(--ramen-deep)] transition active:translate-y-1 active:shadow-none";

/** 오류 안내 상자. 나오면 초점을 옮겨 키보드·낭독기 사용자도 바로 알게 한다 */
export function ErrorNotice({ title, children, onRetry, retried, heading: H = "h3", actions }: Notice & { onRetry: () => void; retried: boolean; heading?: "h1" | "h3"; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="space-y-3 rounded-3xl border-2 border-ink bg-sun-soft p-5 sm:p-7" data-testid="error-notice">
      <H className={`font-black ${H === "h1" ? "text-2xl sm:text-3xl" : "text-xl"}`}>{title}</H>
      <div className="space-y-1">{children}</div>
      {retried && <p className="font-bold">다시 해 봤지만 아직 안 돼요. 페이지를 새로 불러오거나 잠시 뒤에 다시 열어 주세요.</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" onClick={onRetry} className={RETRY_BUTTON}>다시 시도</button>
        {actions}
      </div>
    </div>
  );
}

type Props = Notice & { heading?: "h1" | "h3"; actions?: ReactNode; /** 이 값이 바뀌면(다른 컵·메뉴를 고르면) 저절로 다시 그려 본다 */ watch?: unknown; /** 안내 상자를 감싸는 여백 */ className?: string };

function Fallback({ note, watch, retried, onRetry, className, ...rest }: Omit<Props, "children"> & { note: ReactNode; retried: boolean; onRetry: () => void }, { reset }: ErrorInfo) {
  const failedWith = useRef(watch);
  useEffect(() => {
    if (Object.is(failedWith.current, watch)) return;
    failedWith.current = watch;
    reset();
  }, [watch, reset]);
  return (
    <div className={className}>
      <ErrorNotice
        {...rest}
        retried={retried}
        onRetry={() => {
          onRetry();
          reset();
        }}
      >
        {note}
      </ErrorNotice>
    </div>
  );
}

const Boundary = catchError(Fallback);

export function SafeArea({ note, children, ...rest }: Omit<Props, "children"> & { note: ReactNode; children: ReactNode }) {
  const [retried, setRetried] = useState(false);
  return (
    <Boundary {...rest} note={note} retried={retried} onRetry={() => setRetried(true)}>
      {children}
    </Boundary>
  );
}
