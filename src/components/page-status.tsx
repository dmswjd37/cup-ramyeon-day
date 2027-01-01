"use client";

/** 모든 화면에 붙는 연결 상태: 인터넷이 끊겼을 때, 페이지 이동이 늦을 때. 평소에는 아무것도 보이지 않고 따로 요청을 보내지 않는다 */
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { leavingHref } from "@/lib/pages/leaving";

/** 이보다 빨리 열리면 아무것도 보이지 않는다 */
const SHOW_MS = 500;
const SLOW_MS = 8_000;

const watch = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

const BUTTON = "min-h-11 rounded-xl border-2 border-ink bg-surface px-3.5 py-1.5 font-bold hover:bg-paper-deep";

export function PageStatus() {
  const pathname = usePathname();
  const offline = useSyncExternalStore(watch, () => !navigator.onLine, () => false);
  /** 끊긴 동안 누른 링크. 다시 연결되면 이어서 열 수 있게 둔다 */
  const [blocked, setBlocked] = useState<string | null>(null);
  /** 열리기를 기다리는 페이지. 다른 화면으로 바뀌면 from이 달라져 저절로 사라진다 */
  const [moving, setMoving] = useState<{ href: string; from: string; slow: boolean } | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];
    /** 이미 열고 있는 주소. 늦어져서 「다시 열기」가 나오면 비운다 */
    let opening: string | null = null;
    const stop = () => {
      timers.forEach(clearTimeout);
      timers = [];
      opening = null;
    };
    const onClick = (e: MouseEvent) => {
      const href = leavingHref(e, window.location.href);
      if (!href) return;
      if (!navigator.onLine) {
        // 그대로 두면 브라우저 오류 화면으로 바뀌어 고른 것과 식판이 모두 사라진다
        e.preventDefault();
        e.stopPropagation();
        setClosed(false);
        setBlocked(href);
        return;
      }
      if (href === opening) {
        // 여는 중에 또 누르면 같은 요청이 한 번 더 나간다
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      stop();
      opening = href;
      setBlocked(null);
      setMoving(null);
      timers = [
        setTimeout(() => setMoving({ href, from: pathname, slow: false }), SHOW_MS),
        setTimeout(() => {
          opening = null;
          setMoving({ href, from: pathname, slow: true });
        }, SLOW_MS),
      ];
    };
    const onOffline = () => setClosed(false);
    // 뒤로 가기로 얼려 둔 화면이 다시 나올 때
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      stop();
      setMoving(null);
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("offline", onOffline);
    window.addEventListener("pageshow", onShow);
    return () => {
      stop();
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("pageshow", onShow);
    };
  }, [pathname]);

  let state: "offline" | "back" | "slow" | "moving" | null = null;
  if (offline) state = closed ? null : "offline";
  else if (blocked) state = "back";
  else if (moving?.from === pathname) state = moving.slow ? "slow" : "moving";

  const close = (onClose: () => void) => (
    <button type="button" onClick={onClose} className={BUTTON}>닫기</button>
  );
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center px-4 lg:bottom-6" data-testid="page-status" data-state={state ?? undefined}>
      {state && (
        <div className="pointer-events-auto w-full max-w-md space-y-2 rounded-2xl border-2 border-ink bg-sun-soft px-4 py-3 text-sm">
          {state === "offline" && (
            <>
              <p>
                <strong>네트워크 연결이 끊겼어요.</strong> {blocked ? "지금은 누른 페이지를 열 수 없어요. 다시 연결되면 여기에서 이어서 열 수 있어요." : "이 화면에서는 계속 쓸 수 있고, 다른 페이지는 다시 연결된 뒤에 열 수 있어요."}
              </p>
              {close(() => setClosed(true))}
            </>
          )}
          {state === "back" && (
            <>
              <p><strong>다시 연결됐어요.</strong> 아까 누른 페이지를 열까요?</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.location.assign(blocked!)} className={BUTTON}>페이지 열기</button>
                {close(() => setBlocked(null))}
              </div>
            </>
          )}
          {state === "moving" && <p className="font-bold">페이지를 여는 중이에요.</p>}
          {state === "slow" && (
            <>
              <p><strong>페이지가 늦게 열리고 있어요.</strong> 지금 화면은 그대로 쓸 수 있어요. 조금 더 기다리거나 다시 열어 주세요.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.location.assign(moving!.href)} className={BUTTON}>다시 열기</button>
                {close(() => setMoving(null))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
