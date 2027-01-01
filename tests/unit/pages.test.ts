import { describe, expect, it } from "vitest";
import cupConfig from "../../config/cup-ramen.json";
import { allPaths, brandPages, categoryPages, cupFromHash, cupSlug, findBrand, findCup, pagePath, questionPages, readSlug, sodiumSpread, startWithCup } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { siteUrl } from "@/lib/pages/site";
import { sodiumByAge } from "@/lib/plan/kdri";

const copy = () => structuredClone(data);
const cup = (name: string) => data.products[data.ramen.find((id) => data.products[id].name === name)!];

describe("페이지 목록", () => {
  it("컵라면 주소는 서로 다르고, 순위나 식품코드가 바뀌어도 그대로다", () => {
    const slugs = cupConfig.cups.map((c) => cupSlug({ name: c.label }));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(cupSlug(cup("신라면 큰사발"))).toBe("신라면-큰사발");
    const d = copy();
    d.ramen.reverse();
    d.weekStart = "2027-01-03";
    expect(new Set(allPaths(d))).toEqual(new Set(allPaths(data)));
  });
  it("주소는 모두 다르고, 데이터에 있는 것만 만든다", () => {
    const paths = allPaths(data);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toHaveLength(2 + data.ramen.length + data.resting.length + brandPages(data).length + questionPages(data).length + categoryPages(data).length);
  });
  it("한글 주소: 인코딩, 자모가 나뉜 주소, 깨진 주소", () => {
    const slug = encodeURIComponent("신라면-큰사발");
    for (const s of [slug, "신라면-큰사발", encodeURIComponent("신라면-큰사발".normalize("NFD"))]) expect(findCup(data, s)?.name).toBe("신라면 큰사발");
    expect(readSlug("%E0%A4%A")).toBe("%E0%A4%A");
    expect(findCup(data, "없는-컵")).toBeNull();
  });
});

describe("브랜드와 제품군", () => {
  it("브랜드의 컵은 식약처 제조사 또는 GenRank 이름으로 확인된 것만", () => {
    for (const b of brandPages(data).filter((x) => x.kind === "brand"))
      for (const { cup: c, basis } of b.cups) {
        if (basis === "maker") expect(c.nutrition!.maker).toContain(b.name);
        else expect(c.genrank.some((g) => g.name.startsWith(`${b.name} `))).toBe(true);
      }
    // 다른 회사가 만든 누들핏은 이름을 근거로만 농심에 넣는다
    expect(findBrand(data, "농심")!.cups.find((c) => c.cup.name.startsWith("누들핏"))!.basis).toBe("name");
  });
  it("컵라면 하나가 두 브랜드에 들어가지 않는다", () => {
    const ids = brandPages(data).filter((b) => b.kind === "brand").flatMap((b) => b.cups.map((c) => c.cup.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("주소는 GenRank가 준 slug", () => {
    expect(findBrand(data, "농심-신라면")!.kind).toBe("family");
    const slugs = new Set([...data.brands.map((b) => b.slug), ...data.ramen.flatMap((id) => data.products[id].genrank.map((g) => g.slug))]);
    expect(brandPages(data).every((b) => slugs.has(b.slug))).toBe(true);
  });
});

describe("데이터가 바뀔 때", () => {
  it("이번 주에 추천되지 않은 컵도 주소가 남고, 첫 화면에서 고를 수 있다", () => {
    const d = copy();
    const id = cup("진짬뽕컵").id;
    d.ramen = d.ramen.filter((x) => x !== id);
    d.resting = [id];
    d.products[id].mentions = [];
    expect(allPaths(d)).toContain(pagePath.cup(cup("진짬뽕컵")));
    expect(findCup(d, "진짬뽕컵")!.mentions).toEqual([]);
    expect(cupFromHash(d, "#cup=진짬뽕컵")).toEqual({ id }); // 첫 화면에서는 이번 주 추천과 나눠 보여 준다
    expect(questionPages(d).flatMap((q) => q.cups).some((c) => c.id === id)).toBe(false);
  });
  it("영양값이 하나도 이어지지 않은 질문과 그 카테고리는 만들지 않는다", () => {
    const d = copy();
    d.questions.empty = { text: "이어진 제품이 없는 질문", answers: 6, categories: ["products-empty"] };
    expect(questionPages(d).some((q) => q.slug === "empty")).toBe(false);
    expect(categoryPages(d).some((c) => c.key === "products-empty")).toBe(false);
  });
  it("나트륨 범위: 값이 없는 것은 빼고, 하나뿐이면 견주지 않는다", () => {
    const [a, b] = [structuredClone(cup("신라면컵")), structuredClone(cup("신라면 큰사발"))];
    expect(sodiumSpread({ cups: [a, b], menus: [] })).toMatchObject({ what: "컵라면", count: 2, low: { name: "신라면컵" }, high: { name: "신라면 큰사발" } });
    a.nutrition!.perPackage!.sodiumMg = null;
    expect(sodiumSpread({ cups: [a, b], menus: [] })).toBeNull();
  });
});

describe("첫 화면으로 넘어가기", () => {
  it("목록에 있는 컵만 고르고, 나이대·성별은 주소에 없다", () => {
    const c = cup("신라면컵");
    expect(startWithCup(c)).toBe(`/#cup=${encodeURIComponent("신라면컵")}`);
    expect(cupFromHash(data, startWithCup(c).slice(1))).toEqual({ id: c.id });
    expect(cupFromHash(data, "#cup=없는컵")).toEqual({ id: null });
    expect(cupFromHash(data, "#cup=%E0%A4%A")).toEqual({ id: null });
    expect(cupFromHash(data, "#main")).toBeNull();
    expect(cupFromHash(data, "")).toBeNull();
  });
});

describe("공개 주소와 기준", () => {
  it("SITE_URL → Vercel 대표 주소 → 내 컴퓨터", () => {
    expect(siteUrl({ SITE_URL: "https://a.kr/", VERCEL_PROJECT_PRODUCTION_URL: "b.vercel.app" })).toBe("https://a.kr");
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "b.vercel.app" })).toBe("https://b.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
  it("나이대별 나트륨 기준을 묶는다", () => {
    expect(sodiumByAge()).toEqual([{ label: "12~64세", mg: 2300 }, { label: "65~74세", mg: 1900 }, { label: "75세 이상", mg: 1800 }]);
  });
});
