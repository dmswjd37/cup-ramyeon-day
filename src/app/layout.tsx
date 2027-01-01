import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Suspense } from "react";
import { PageStatus } from "@/components/page-status";
import { SiteHeader } from "@/components/site-header";
import { SITE_NAME, siteUrl } from "@/lib/pages/site";

// 이 서비스가 쓰는 글자만 추린 Pretendard(굵기마다 약 75KB, scripts/build-fonts.py). 없는 글자는 기기 글꼴로 나온다
const sans = localFont({
  src: [
    { path: "../assets/fonts/CupRamyeonSans-Medium.woff2", weight: "400 600" },
    { path: "../assets/fonts/CupRamyeonSans-ExtraBold.woff2", weight: "700 900" },
  ],
  variable: "--font-cup",
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  verification: {
    google: "SYtYJxp_1x9QuLGwgE44wS2pDqyMLviu8tEz5nFKAKo",
    other: { "naver-site-verification": "dffdd12ca2d40fa09bbcb5b33f5b6def82ddf972" },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={sans.variable}>
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-30 focus:rounded-xl focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
          본문으로 건너뛰기
        </a>
        <SiteHeader />
        {children}
        <Suspense fallback={null}>
          <PageStatus />
        </Suspense>
      </body>
    </html>
  );
}
