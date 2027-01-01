import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { MealCardData } from "@/lib/plan/meal-card";
import { CARD, MealCard } from "./meal-card";

export const CARD_FILE = "컵라면먹은날-한끼식판.png";

/** 누른 순간의 식판을 이 기기 안에서 PNG로 만든다. 외부 이미지·글꼴·서버를 쓰지 않는다 */
export async function cardImage(card: MealCardData): Promise<File> {
  const box = document.createElement("div");
  const root = createRoot(box);
  let svg: string;
  try {
    flushSync(() => root.render(<MealCard card={card} />));
    svg = new XMLSerializer().serializeToString(box.querySelector("svg")!);
  } finally {
    root.unmount();
  }

  const image = new Image();
  await new Promise<void>((done, fail) => {
    image.onload = () => done();
    image.onerror = () => fail(new Error("그림을 읽지 못했습니다."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const canvas = document.createElement("canvas");
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const paint = canvas.getContext("2d");
  if (!paint) throw new Error("그림을 그릴 수 없습니다.");
  paint.drawImage(image, 0, 0, CARD.width, CARD.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("그림 파일을 만들지 못했습니다.");
  return new File([blob], CARD_FILE, { type: "image/png" });
}

/** 이 기기가 그림 파일 공유를 지원하는지 */
export function canShareImage() {
  try {
    return typeof navigator.share === "function" && Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] }));
  } catch {
    return false;
  }
}
