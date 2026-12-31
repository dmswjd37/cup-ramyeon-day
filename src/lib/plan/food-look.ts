/** 메뉴명으로 식판 그림(그릇 + 색 + 재료)을 정한다. 실제 음식 사진이 아니라 이름에 나온 것을 그린다 */
import type { MealItem } from "./types";

export type Vessel = "rice" | "soup" | "topped" | "fried" | "lunchbox" | "gimbap" | "salad" | "plate" | "drink" | "yogurt";

export type Dish =
  | "curry" | "jjajang" | "eggCustard" | "skewer" | "pancake" | "dumpling" | "roll" | "katsu"
  | "patty" | "fish" | "eel" | "salmon" | "octopus" | "shrimp" | "scallop" | "ribs"
  | "wing" | "chicken" | "steak" | "bulgogi" | "spicyPork" | "slices" | "sausage" | "tuna"
  | "tofu" | "mushroom" | "noodles" | "kimchi" | "vegetable" | "stew";
export type Topping =
  | "tofu" | "seaweed" | "shrimp" | "clam" | "fish" | "crab" | "octopus" | "meatball"
  | "chicken" | "beef" | "mushroom" | "sprout" | "greens" | "root" | "jelly" | "tomato"
  | "kimchi";

export type FoodLook =
  | { vessel: "rice"; tone: "white" | "black" | "brown" | "mixed" }
  | { vessel: "soup"; tone: "clear" | "red" | "brown" | "white"; toppings: Topping[] }
  | { vessel: "drink"; tone: "choco" | "banana" | "melon" | "coffee" | "milktea" | "mint" | "grain" }
  | { vessel: "yogurt" | "gimbap" }
  | { vessel: "topped" | "fried" | "lunchbox" | "salad" | "plate"; dishes: Dish[] };

/** 위에 있을수록 먼저 고른다 */
const DISH_RULES: [RegExp, Dish][] = [
  [/카레|커리/, "curry"],
  [/짜장/, "jjajang"],
  [/계란찜/, "eggCustard"],
  [/꼬치/, "skewer"],
  [/팬케익|프리타타|크러스트|[가-힣]전$/, "pancake"],
  [/만두|완자/, "dumpling"],
  [/순대|말이|쌈|롤|두부선/, "roll"],
  [/돈까스|돈카츠|치킨까스|가라아게/, "katsu"],
  [/떡갈비|함박|햄버그|너비아니/, "patty"],
  [/장어/, "eel"],
  [/연어/, "salmon"],
  [/삼치|고등어|조기|동태|코다리|광어|대구|생선/, "fish"],
  [/낙지|오징어|오삼|주꾸미|문어/, "octopus"],
  [/관자|전복/, "scallop"],
  [/새우|해물|해산물/, "shrimp"],
  [/등갈비|돼지갈비|LA갈비|갈비찜|폭찹/, "ribs"],
  [/닭날개|닭강정|치킨|3배/, "wing"],
  [/닭|오리|삼계/, "chicken"],
  [/스테이크|와규|타다키|육회/, "steak"],
  [/제육|김치찌개/, "spicyPork"],
  [/불고기|쇠고기|소고기|양고기/, "bulgogi"],
  [/수육|족발|편육|삼겹|고기맥시멈/, "slices"],
  [/햄|소시지|베이컨|부대/, "sausage"],
  [/참치|멸추/, "tuna"],
  [/두부/, "tofu"],
  [/버섯|양송이/, "mushroom"],
  [/잡채/, "noodles"],
  [/김치|깍두기|묵은지/, "kimchi"],
  [/나물|비빔밥|라타투이|채소|야채|미역|강된장|콩나물|부추|키위/, "vegetable"],
];

/** 이름만으로 알 수 없는 레시피는 실제 재료를 보고 정했다 */
const BY_INGREDIENTS: Record<string, Dish[]> = {
  "봄날의 연못": ["octopus"],
  룰룰랄라: ["bulgogi"],
  "삼삼한 롤": ["salmon"],
  "세 가지 미니 에피타이저": ["salmon", "shrimp"],
  동글동글도넛: ["patty"],
  // 스테이크·떡갈비라는 이름이지만 생선·닭고기다
  광어스테이크: ["fish"],
  닭고기스테이크: ["chicken"],
  감닭떡갈비: ["patty"],
};

const TOPPING_RULES: [RegExp, Topping][] = [
  [/꽃게/, "crab"],
  [/주꾸미|낙지/, "octopus"],
  [/완자|옹심이|알탕|알토란/, "meatball"],
  [/새우/, "shrimp"],
  [/바지락|홍합|굴|키조개|해물|바다/, "clam"],
  [/황태|북어|코다리|가자미/, "fish"],
  [/삼계|초계|닭/, "chicken"],
  [/소고기|육개장|갈비탕|설렁탕|곰탕|돼지국밥|밀푀유/, "beef"],
  [/토마토/, "tomato"],
  [/김치|묵은지/, "kimchi"],
  [/미역|매생이/, "seaweed"],
  [/도토리묵|곤약/, "jelly"],
  [/두부/, "tofu"],
  [/버섯|송이/, "mushroom"],
  [/콩나물/, "sprout"],
  [/시금치|배추|배춧|청경채|쑥|무순|해장/, "greens"],
  [/감자|토란|무국|단호박|사과/, "root"],
];

/** 겹치지 않게 앞에서부터 max개 */
function pick<T>(name: string, rules: [RegExp, T][], max: number): T[] {
  return [...new Set(rules.filter(([re]) => re.test(name)).map(([, x]) => x))].slice(0, max);
}

/** "불고기 소스를 곁들인 두부구이" → "두부구이": 소스·드레싱은 그리지 않는다 */
const withoutSauce = (name: string) => name.replace(/^.*?(소스|드레싱|커리)(을|를)?( 곁들인)?\s*(?=\S)/, "").replace(/(와|과|&)\s*[^&]*(소스|드레싱)$/, "");

function soup(name: string): FoodLook {
  const tone = /육개장|김치|묵은지|토마토/.test(name) ? "red" : /된장|해장국/.test(name) && !/맑은/.test(name) ? "brown" : /설렁탕|곰탕|돼지국밥|들깨|콩국|스프/.test(name) ? "white" : "clear";
  const toppings = pick(name, TOPPING_RULES, 3);
  return { vessel: "soup", tone, toppings: toppings.length ? toppings : ["tofu", "greens"] };
}

function rice(name: string): FoodLook {
  return { vessel: "rice", tone: name.includes("흑미") ? "black" : name.includes("현미") ? "brown" : /혼합|잡곡/.test(name) ? "mixed" : "white" };
}

function drink(name: string): FoodLook {
  const tone = /민트/.test(name) ? "mint" : /커피|모카/.test(name) ? "coffee" : /초코|티라미수/.test(name) ? "choco" : /바나나/.test(name) ? "banana" : /멜론/.test(name) ? "melon" : /밀크티/.test(name) ? "milktea" : "grain";
  return { vessel: "drink", tone };
}

export function foodLook({ name, slot, bowl, recipe, styles }: MealItem): FoodLook {
  if (slot === "base") return rice(name);
  if (slot === "side") return recipe ? soup(name) : name.includes("요거트") ? { vessel: "yogurt" } : drink(name);
  if (name.includes("김밥")) return { vessel: "gimbap" };
  if (recipe ? false : /국밥|탕밥|찌개밥|해장국|설렁탕|육개장/.test(name)) return soup(name);
  const found = BY_INGREDIENTS[name] ?? pick(withoutSauce(name), DISH_RULES, 2);
  if (bowl && styles.includes("buy")) return { vessel: "lunchbox", dishes: found.length ? found : ["bulgogi", "vegetable"] };
  const vessel = bowl ? (name.includes("볶음밥") ? "fried" : "topped") : name.includes("샐러드") ? "salad" : "plate";
  return { vessel, dishes: (found.length ? found : (["stew"] as Dish[])).slice(0, vessel === "topped" ? 1 : 2) };
}
