import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cupQuestions, cupsForQuestion, priceTag, questionLabel, searchCups } from "@/lib/plan/cups";
import type { AppData } from "@/lib/plan/types";

const data = JSON.parse(readFileSync("tests/fixtures/app-data.json", "utf8")) as AppData;
const SPICY = "food-instant-best-spicy-ramen";
const TASTY = "instant-noodles-ready-meals-ko";
const cup = (name: string) => searchCups(data, "", null).find((p) => p.name === name)!;

describe("진열대 가격표", () => {
  it("질문을 고르면 그 질문의 답변 수만, 아니면 가장 많은 질문 하나의 수를 적는다. 더하지 않는다", () => {
    const p = cup("신라면 큰사발"); // 매운 라면 2, 맛있는 라면 6
    expect(priceTag(p, null)).toMatchObject({ slug: TASTY, answers: 6 });
    expect(priceTag(p, SPICY)).toMatchObject({ slug: SPICY, answers: 2 });
    expect(priceTag(p, "food-instant-best-diet-meal")).toBeNull();
    for (const c of searchCups(data, "", null)) {
      const tag = priceTag(c, null)!;
      expect(c.mentions).toContainEqual(tag);
      expect(tag.answers).toBe(Math.max(...c.mentions.map((m) => m.answers)));
      expect(tag.answers).toBeLessThanOrEqual(data.questions[tag.slug].answers);
    }
  });
  it("추천 기록이 없는 컵에는 가격표가 없다", () => {
    expect(priceTag({ ...cup("신라면컵"), mentions: [] }, null)).toBeNull();
  });
});

describe("질문으로 거르기", () => {
  it("컵라면이 추천된 질문만, 컵 수와 함께 나온다", () => {
    const list = cupQuestions(data);
    expect(list.map((q) => q.slug)).not.toContain("food-dairy-best-greek-yogurt");
    for (const q of list) expect(cupsForQuestion(searchCups(data, "", null), q.slug)).toHaveLength(q.cups);
  });
  it("그 질문의 추천 답변이 많은 순서이고, 원래 목록은 바꾸지 않는다", () => {
    const all = searchCups(data, "", null);
    const before = all.map((p) => p.id);
    const answers = cupsForQuestion(all, SPICY).map((p) => priceTag(p, SPICY)!.answers);
    expect(answers).toEqual([...answers].sort((a, b) => b - a));
    expect(all.map((p) => p.id)).toEqual(before);
  });
  it("짧은 이름이 없는 질문은 원문을 쓴다", () => {
    expect(questionLabel(data, "food-dairy-best-greek-yogurt")).toBe("꾸덕한 그릭요거트 추천해 줘");
  });
});
