"use client";

import "./globals.css";
import { RETRY_BUTTON } from "@/components/safe-area";

/** 머리글까지 그리지 못했을 때 나오는 마지막 화면. 바깥 틀(layout.tsx)을 대신하므로 html부터 적는다 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ko">
      <body className="min-h-screen">
        <title>화면을 열지 못했어요 | 컵라면 먹은 날</title>
        <main id="main" className="mx-auto max-w-xl space-y-4 px-4 py-16" data-testid="global-error">
          <p className="font-black text-ramen-deep">컵라면 먹은 날</p>
          <div role="alert" className="space-y-4">
          <h1 className="text-3xl font-black">화면을 열지 못했어요</h1>
          <p>화면을 그리다 문제가 생겼어요. 컵라면과 영양 자료는 그대로 있어요. 다시 시도하거나 첫 화면을 새로 열어 주세요.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => retry()} className={RETRY_BUTTON}>다시 시도</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 오류가 남지 않게 새로 불러온다 */}
            <a href="/" className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">첫 화면으로</a>
          </div>
        </main>
      </body>
    </html>
  );
}
