import { describe, expect, it } from "vitest";
import appData from "@/data/app-data.json";
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { entityNamed, priceTag } from "@/lib/plan/cups";
import { validateAppData } from "@/lib/refresh/validate";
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

  it("추천 수마다 그 수를 낸 이름이 있고, 첫 번째 이름과 다를 수 있다", () => {
    for (const p of Object.values(data.products)) for (const m of p.mentions) expect(p.genrank).toContainEqual(m.entity);
    for (const b of data.brands) for (const m of b.mentions) expect(m.entity).toEqual({ name: b.name, slug: b.slug });
    const jin = Object.values(data.products).find((p) => p.name === "진라면컵 매운맛")!;
    expect(jin.genrank[0].name).toBe("오뚜기 진라면");
    expect(priceTag(jin, "food-instant-best-spicy-ramen")!.entity.name).toBe("진라면 매운맛");
  });

  it("이은 적 없는 이름이 출처면 공개하지 않는다", () => {
    const wrong = structuredClone(data);
    wrong.products[wrong.ramen[0]].mentions[0].entity = { name: "다른 라면", slug: "다른-라면" };
    expect(validateAppData(wrong, null).errors).toContainEqual(expect.stringContaining("GenRank 출처가"));
  });

  it("소식의 이름은 하나로 정해질 때만 잇는다", () => {
    expect(entityNamed(data, "농심 신라면")).toEqual({ name: "농심 신라면", slug: "농심-신라면" });
    expect(entityNamed(data, "없는 라면")).toBeNull();
    const twice = structuredClone(data);
    twice.products[twice.ramen[0]].genrank.push({ name: "농심 신라면", slug: "다른-slug" });
    expect(entityNamed(twice, "농심 신라면")).toBeNull();
    for (const a of data.news!.answers) expect(entityNamed(data, a.name), a.name).not.toBeNull();
  });

  it("모든 질문에 카테고리가 있다", () => {
    expect(Object.values(data.questions).every((q) => q.categories.length > 0)).toBe(true);
  });
});
