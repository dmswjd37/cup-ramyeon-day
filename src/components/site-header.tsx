/** 머리글 로고: 옆에서 본 컵라면(김, 반쯤 열린 뚜껑). 장식이라 글자 이름을 함께 둔다 */
function CupLogo() {
  return (
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      {/* 김 */}
      <path d="M15 9 q-2.5 -3 0 -6" fill="none" stroke="#b3261e" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      <path d="M21 9 q-2.5 -3 0 -6" fill="none" stroke="#b3261e" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      {/* 컵 몸통 */}
      <path d="M7 14 H33 L30 35 Q20 37.5 10 35 Z" fill="#b3261e" />
      <path d="M8.2 21 H31.8" stroke="#f5b700" strokeWidth="2.6" />
      <path d="M9 26.5 q2.75 -2 5.5 0 t5.5 0 t5.5 0 t5.5 0" fill="none" stroke="#fff3cc" strokeWidth="1.6" />
      {/* 테두리와 반쯤 열린 뚜껑 */}
      <rect x="5.5" y="12" width="29" height="3.5" rx="1.75" fill="#8c1d17" />
      <path d="M22 12 L35 7.5 a1.6 1.6 0 0 1 1.9 2.2 L34 12 Z" fill="#f5e6c8" stroke="#8c1d17" strokeWidth="1" />
    </svg>
  );
}

/** 모든 화면 위에 붙는 머리글. 서비스 이름을 누르면 첫 화면으로 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-ramen-deep/15 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-10">
        {/* 같은 주소(/)에서도 고르기 화면부터 다시 시작하도록 새로 불러온다. next/link는 같은 주소면 화면 상태를 유지한다 */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" data-reload className="flex items-center gap-2 rounded-xl px-1 py-1" aria-label="컵라면 먹은 날 첫 화면">
          <CupLogo />
          <span className="text-xl font-black tracking-tight text-ramen-deep">컵라면 먹은 날</span>
        </a>
      </div>
    </header>
  );
}
