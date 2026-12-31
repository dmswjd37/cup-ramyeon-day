import { expect, test } from "vitest";
import data from "@/data/app-data.json";
import { foodLook } from "@/lib/plan/food-look";
import type { AppData } from "@/lib/plan/types";

const items = (data as unknown as AppData).meal.items;
const look = (name: string) => foodLook(items.find((i) => i.name === name)!);

test("식판 그림은 메뉴명에 나온 음식을 그린다", () => {
  expect(look("쎈쿡 흑미밥")).toEqual({ vessel: "rice", tone: "black" });
  expect(look("황태미역국")).toEqual({ vessel: "soup", tone: "clear", toppings: ["fish", "seaweed"] });
  expect(look("된장 두부찌개")).toEqual({ vessel: "soup", tone: "brown", toppings: ["tofu"] });
  expect(look("더단백 드링크 민트초코")).toEqual({ vessel: "drink", tone: "mint" });
  expect(look("고등어구이")).toEqual({ vessel: "plate", dishes: ["fish"] });
  expect(look("연어샐러드")).toEqual({ vessel: "salad", dishes: ["salmon"] });
  expect(look("오뚜기 컵밥 제육덮밥")).toEqual({ vessel: "topped", dishes: ["spicyPork"] });
  expect(look("애슐리 통새우볶음밥")).toEqual({ vessel: "fried", dishes: ["shrimp"] });
  expect(look("혜자로운 집밥 함박&돈까스")).toEqual({ vessel: "lunchbox", dishes: ["katsu", "patty"] });
  expect(look("혜자로운 한끼 참치마요김밥")).toEqual({ vessel: "gimbap" });
});

test("소스·드레싱에 든 재료나 이름과 다른 고기는 그리지 않는다", () => {
  expect(look("불고기 소스를 곁들인 두부구이")).toEqual({ vessel: "plate", dishes: ["tofu"] });
  expect(look("광어스테이크")).toEqual({ vessel: "plate", dishes: ["fish"] });
});

test("모든 레시피의 그림이 이름이나 재료로 정해진다", () => {
  expect(items.filter((i) => i.recipe && i.slot === "main" && JSON.stringify(foodLook(i)).includes("stew")).map((i) => i.name)).toEqual([]);
});
