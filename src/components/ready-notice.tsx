"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * 첫 HTML은 보이지만 고르기 기능(자바스크립트)이 아직 안 온 동안의 안내. 준비되면 사라진다.
 * 자바스크립트가 끝내 오지 않아도 나와야 하므로, 늦게 나타나는 것과 문장이 바뀌는 것은 CSS로만 한다(globals.css의 wait-*).
 */
export function ReadyNotice() {
  const ready = useSyncExternalStore(never, () => true, () => false);
  if (ready) return null;
  return (
    <div role="status" className="wait-notice fixed inset-x-0 bottom-24 z-20 mx-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-2 border-ink bg-sun-soft px-4 py-3 text-sm lg:bottom-6" data-testid="ready-notice">
      <p className="font-bold">고르기 기능을 준비하고 있어요. 조금만 기다려 주세요.</p>
      <p className="wait-slow">
        평소보다 오래 걸리고 있어요. 네트워크 연결을 확인하고{" "}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 자바스크립트가 오지 않았을 때 누르는 링크라 새로 불러와야 한다 */}
        <a href="/" className="font-bold underline underline-offset-2">다시 불러오기</a>를 눌러 주세요. 자바스크립트를 꺼 두었다면 켜야 쓸 수 있어요.
      </p>
    </div>
  );
}
