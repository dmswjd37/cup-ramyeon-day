"use client";

import { useState } from "react";
import { ErrorNotice } from "@/components/safe-area";

/** 페이지를 그리다 오류가 났을 때. 머리글은 그대로 남는다 */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const [retried, setRetried] = useState(false);
  return (
    <main id="main" className="mx-auto max-w-xl px-4 py-16">
      <ErrorNotice
        heading="h1"
        title="이 페이지를 보여 드리지 못했어요"
        retried={retried}
        onRetry={() => {
          setRetried(true);
          retry();
        }}
        actions={
          // 첫 화면도 새로 불러와야 오류가 남지 않는다
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/" data-reload className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">첫 화면으로</a>
        }
      >
        <p>화면을 그리다 문제가 생겼어요. 컵라면과 영양 자료는 그대로 있어요.</p>
        <p>다시 시도하거나 첫 화면에서 새로 시작해 주세요.</p>
      </ErrorNotice>
    </main>
  );
}
