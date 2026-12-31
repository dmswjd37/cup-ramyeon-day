import type { Metadata } from "next";

export const SITE_NAME = "컵라면 먹은 날";

/** 공개 주소. SITE_URL이 있으면 그것을, 없으면 Vercel이 빌드 때 알려 주는 대표 주소를 쓴다 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const url = env.SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`) || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/** 페이지마다 다른 제목·설명·대표 주소. 공유 이미지는 같은 폴더의 opengraph-image.tsx가 붙는다 */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, locale: "ko_KR", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}
