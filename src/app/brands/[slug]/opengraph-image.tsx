import { notFound } from "next/navigation";
import { findBrand, sodiumSpread } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { fact, ogImage } from "@/lib/pages/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "컵라면 나트륨 비교";
export { generateStaticParams } from "./page";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = findBrand(data, (await params).slug);
  if (!x) notFound();
  const cups = x.cups.map((c) => c.cup);
  const s = sodiumSpread({ cups, menus: [] });
  return ogImage({
    kicker: x.kind === "brand" ? "브랜드" : "큰컵과 작은컵",
    title: x.pair ? `${x.name}, 컵 크기만 달라도?` : `${x.name} 컵라면 ${cups.length}종`,
    facts: x.pair ? [{ label: "작은컵 무게", value: `큰컵의 ${Math.round(x.pair.weight * 100)}%` }, { label: "나트륨", value: `${Math.round(x.pair.sodium * 100)}%` }] : s ? [...fact("나트륨 최소", s.low.sodiumMg, "mg"), ...fact("최대", s.high.sodiumMg, "mg")] : [],
    lids: cups,
  });
}
