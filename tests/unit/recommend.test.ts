import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { displayName, eatRamen } from "@/lib/plan/recommend";
import type { AppData } from "@/lib/plan/types";

const data = appData as unknown as AppData;
const shin = data.ramen.find((id) => data.products[id].name === "신라면 큰사발")!;

describe("라면 먹은 뒤", () => {
  it("남은 나트륨 = 기준 - 먹은 라면", () => {
    expect(eatRamen(data, shin, 2300).remainingSodiumMg).toBe(Math.round(2300 - data.products[shin].nutrition!.perPackage!.sodiumMg!));
  });
  it("영양 정보가 없는 라면은 계산하지 않는다", () => {
    expect(() => eatRamen({ ...data, products: { [shin]: { ...data.products[shin], nutrition: null } } }, shin, 2300)).toThrow();
  });
  it("묶음 표기를 이름에서 뗀다", () => {
    expect(displayName("농심 얼큰한 너구리 (120g X 20개)")).toBe("농심 얼큰한 너구리");
    expect(displayName("신라면 더 레드")).toBe("신라면 더 레드");
  });
});

describe("고정된 화면용 데이터", () => {
  it("화면에 쓰는 제품과 질문만 담는다", () => {
    const used = new Set([...data.ramen, ...data.resting, ...data.meal.items.flatMap((i) => i.productId ?? [])]);
    expect(new Set(Object.keys(data.products))).toEqual(used);
    const slugs = new Set([...Object.values(data.products).flatMap((p) => p.mentions.map((m) => m.slug)), ...(data.insight?.questions ?? [])]);
    expect(new Set(Object.keys(data.questions))).toEqual(slugs);
  });
  it("AI 답변 숫자의 전체 개수 = 질문별 답변 수의 합", () => {
    if (!data.insight) return;
    expect(data.insight.questions.reduce((n, s) => n + data.questions[s].answers, 0)).toBe(data.insight.answers);
  });
});
