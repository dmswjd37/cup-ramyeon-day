import { data } from "@/lib/pages/data";
import { ogImage } from "@/lib/pages/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "컵라면 먹은 날: 국물까지 마셨는데, 다음 끼니는 뭐 먹지?";

export default function Image() {
  return ogImage({ kicker: "컵라면과 다음 끼니", title: "국물까지 마셨는데, 다음 끼니는 뭐 먹지?", facts: [{ label: "고를 수 있는 컵라면", value: `${data.ramen.length}종` }], cup: data.products[data.ramen[0]] });
}
