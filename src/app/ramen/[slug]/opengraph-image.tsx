import { notFound } from "next/navigation";
import { findCup } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { fact, ogImage } from "@/lib/pages/og";
import { displayName } from "@/lib/plan/recommend";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "컵라면 1개 영양값";
export { generateStaticParams } from "./page";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = findCup(data, (await params).slug);
  if (!x) notFound();
  const one = x.nutrition!.perPackage!;
  return ogImage({ kicker: `${x.cupSize} · 1개 ${x.nutrition!.packageAmount}${x.nutrition!.unit}`, title: displayName(x.name), facts: [...fact("나트륨", one.sodiumMg, "mg"), ...fact("열량", one.energyKcal, "kcal")], cup: x });
}
