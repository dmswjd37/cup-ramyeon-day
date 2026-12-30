import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "컵라면 먹은 날",
  description: "국물까지 마셨는데, 저녁 먹어도 돼? 먹은 컵라면과 나이대·성별로 남은 하루 영양을 계산하고 AI가 추천한 먹을거리를 골라 드려요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-30 focus:rounded-xl focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
          본문으로 건너뛰기
        </a>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
