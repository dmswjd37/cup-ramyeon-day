import { cupsWithPage } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { ogImage } from "@/lib/pages/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "컵라면 나트륨·열량 비교";

export default function Image() {
  const cups = cupsWithPage(data);
  return ogImage({ kicker: "컵라면 영양정보", title: `컵라면 ${cups.length}종, 나트륨은 얼마나 될까요?`, facts: [{ label: "큰컵", value: `${cups.filter((c) => c.cupSize === "큰컵").length}종` }, { label: "작은컵", value: `${cups.filter((c) => c.cupSize === "작은컵").length}종` }], lids: cups });
}
