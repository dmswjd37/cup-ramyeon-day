import type { ReactNode } from "react";

/** GenRank.com으로 나가는 링크: 새 창, 화면낭독기에 "GenRank.com, 새 창"을 알린다 */
export function GenRankLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`font-bold text-[#1f4a73] underline decoration-1 underline-offset-2 hover:decoration-2 ${className}`}
      data-testid="genrank-link"
    >
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (GenRank.com, 새 창)</span>
    </a>
  );
}
