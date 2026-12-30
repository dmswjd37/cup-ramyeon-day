import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import type { AppData } from "@/lib/plan/types";

const data = appData as unknown as AppData;

describe("GenRank 링크", () => {
  it("API 응답 출처에 나온 주소와 같은 형식", () => {
    // 2026-12-27 주 응답 citations에 실제로 있던 주소
    expect(genrankQuestionUrl("food-instant-best-spicy-ramen")).toBe("https://www.genrank.com/ko-kr/q/food-instant-best-spicy-ramen");
    expect(genrankEntityUrl("농심-신라면")).toBe("https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4");
    expect(genrankCategoryUrl("products-food-breakfast")).toBe("https://www.genrank.com/ko-kr/c/products-food-breakfast");
  });

  it("화면의 모든 제품에 API가 준 GenRank 제품 slug가 있다", () => {
    const products = Object.values(data.products);
    expect(products.every((p) => p.genrank.length > 0 && p.genrank.every((g) => g.slug.length > 0))).toBe(true);
    expect(data.products[data.ramen.find((id) => data.products[id].name === "신라면 큰사발")!].genrank).toEqual([{ name: "농심 신라면", slug: "농심-신라면" }]);
  });

  it("모든 질문에 카테고리가 있다", () => {
    expect(Object.values(data.questions).every((q) => q.categories.length > 0)).toBe(true);
  });
});
