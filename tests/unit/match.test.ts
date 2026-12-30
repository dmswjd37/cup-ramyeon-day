import { describe, expect, it } from "vitest";
import { isProductLine, judge, normalizeName, notProductReason, queryVariants, splitMaker } from "@/lib/food/match";
import { toFoodItem, toNumber } from "@/lib/food/nutrition";

const item = (name: string, maker = "농심(주)", group = "가공식품") => toFoodItem({ FOOD_CD: name, FOOD_NM_KR: name, DB_GRP_NM: group, MAKER_NM: maker, AMT_NUM1: "417", AMT_NUM13: "" } as never);

describe("제품 아닌 이름 거르기", () => {
  it("편의점·결제수단·회사는 제품이 아니다", () => {
    expect(notProductReason("GS25")).toBe("store");
    expect(notProductReason("CU")).toBe("store");
    expect(notProductReason("토스페이")).toBe("payment");
    expect(notProductReason("농심")).toBe("company");
    expect(notProductReason("농심 신라면")).toBeNull();
    expect(notProductReason("CU 7첩한상")).toBeNull();
  });
  it("시리즈·N종은 묶음으로 본다", () => {
    expect(isProductLine("비비고 만두 시리즈")).toBe(true);
    expect(isProductLine("애슐리 볶음밥 10인분")).toBe(true);
    expect(isProductLine("불닭볶음면")).toBe(false);
  });
});

describe("이름 맞추기", () => {
  it("제조사 접두어를 떼고 비교한다", () => {
    expect(splitMaker("농심 신라면")).toEqual({ maker: "농심", rest: "신라면" });
    expect(splitMaker("농심")).toEqual({ maker: null, rest: "농심" });
    expect(normalizeName("신라면 더 레드(컵)")).toBe("신라면더레드");
    expect(queryVariants("농심 신라면 건면")).toEqual(["신라면 건면", "신라면건면", "신라면"]);
  });
  it("이름이 같으면 exact, 포함이면 candidates, 가공식품만 본다", () => {
    expect(judge("농심 신라면", [item("신라면"), item("신라면 건면")]).verdict).toBe("exact");
    expect(judge("농심 신라면", [item("신라면")]).makerAgrees).toBe(true);
    expect(judge("신라면 더 레드", [item("신라면")]).verdict).toBe("candidates");
    expect(judge("신라면", [item("신라면", "x", "음식")]).verdict).toBe("none");
  });
  it("빈 영양값은 0이 아니라 정보 없음(null)", () => {
    expect(toNumber("")).toBeNull();
    expect(item("신라면").nutrients).toMatchObject({ energyKcal: 417, sodiumMg: null });
  });
});

describe("조회어 정리", () => {
  it("%는 빼고 조회한다(영양 DB가 오류를 돌려줌)", () => {
    expect(queryVariants("2% 부족할때 제로")[0]).toBe("2 부족할때 제로");
  });
});

describe("제조사가 붙은 DB 이름", () => {
  it("DB 이름에 제조사가 있어도 같은 이름이면 exact", () => {
    expect(judge("팔도 틈새라면 빨계떡", [item("팔도 틈새라면 빨계떡", "팔도")]).verdict).toBe("exact");
  });
});
