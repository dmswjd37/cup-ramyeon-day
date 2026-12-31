import { notFound } from "next/navigation";
import { findQuestion, sodiumSpread } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { fact, ogImage } from "@/lib/pages/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "AI 추천 제품의 영양값";
export { generateStaticParams } from "./page";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = findQuestion(data, (await params).slug);
  if (!x) notFound();
  const s = sodiumSpread(x);
  return ogImage({ kicker: "AI에게 이렇게 물었어요", title: `「${x.text}」`, facts: s ? [...fact(`${s.what} 나트륨 최소`, s.low.sodiumMg, "mg"), ...fact("최대", s.high.sodiumMg, "mg")] : [], lids: x.cups, foods: x.menus });
}
