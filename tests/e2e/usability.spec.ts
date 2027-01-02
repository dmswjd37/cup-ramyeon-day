/**
 * 처음 온 사람, 다시 온 사람, 저장이 안 되는 경우. 장애와 바뀐 데이터는 이 파일 안에서 브라우저 쪽만 바꿔 만든다.
 * 화면 그림 남기기: USABILITY_SHOTS=1 (reports/screens/usability/)
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { choosePerson, openFit } from "./fit";

const KEY = "cup-ramyeon-day";
const SIMPLE = /간단히 차려/;
const shot = async (page: Page, name: string) => {
  if (!process.env.USABILITY_SHOTS) return;
  const size = page.viewportSize()!.width < 600 ? "mobile" : "pc";
  await page.waitForTimeout(400);
  await page.screenshot({ path: `reports/screens/usability/${name}-${size}.jpg`, type: "jpeg", quality: 80, scale: "css" });
};
const healthy = async (page: Page) => {
  await page.waitForTimeout(300); // 색이 바뀌는 중에는 대비를 재지 않는다
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
};
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.getByTestId("ready-notice")).toHaveCount(0);
};
const lids = (page: Page) => page.getByTestId("ramen-list").getByRole("button");
const search = (page: Page) => page.getByRole("textbox", { name: /이름으로 찾기/ });
const stored = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
const reference = (page: Page) => choosePerson(page);
const style = (page: Page, name = SIMPLE) => page.getByTestId("meal-choices").getByRole("button", { name }).click();
const foods = (page: Page) => page.getByTestId("tray").locator("p.font-black").allInnerTexts();
/** 기록이 있는 채로 연다 */
const withStored = (page: Page, value: unknown) =>
  page.addInitScript(([k, v]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem(k, v);
  }, [KEY, typeof value === "string" ? value : JSON.stringify(value)]);
/** 첫 화면에 실린 데이터만 바꾼다. 서버의 데이터는 그대로다 */
const withData = (page: Page, edit: (html: string) => string) =>
  page.route((url) => url.pathname === "/" && !url.search, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const next = edit(html);
    expect(next, "바꿀 데이터를 찾지 못함").not.toBe(html);
    await route.fulfill({ response, body: next });
  });
const JJAMBBONG = /\\"id\\":\\"(cup:[^"\\]+)\\",\\"name\\":\\"진짬뽕컵\\"/;
/** 진짬뽕컵을 이번 주 추천에서 뺀 주 */
const dropped = (week: string | null) => (html: string) => {
  const id = html.match(JJAMBBONG)![1];
  return html
    .replace(JJAMBBONG, (m) => (week ? `${m},\\"lastRecommended\\":\\"${week}\\"` : m))
    .replace(/(\\"ramen\\":\[)([^\]]*)(\])/, (_, a, list: string, b) => a + list.split(",").filter((x) => !x.includes(id)).join(",") + b)
    .replace(/(\\",\\"name\\":\\"진짬뽕컵\\",.*?\\"mentions\\":\[)[^\]]*\]/, "$1]")
    .replace(/(\\"name\\":\\"진짬뽕컵\\",\\"change\\":\\")in/, "$1out") // 소식도 「새로 추천」이 아니라 「빠짐」
    .replace(/\\"resting\\":\[\]/, `\\"resting\\":[\\"${id}\\"]`);
};
const tray = (over: object = {}) => ({
  id: "t1",
  savedOn: "2026-12-21",
  weekStart: "2026-12-20",
  cup: { name: "신라면 큰사발", sodiumMg: 1550.4, energyKcal: 501.6, listed: true },
  style: "simple",
  foods: { main: { id: "food:없는코드", name: "사라진 볶음밥", energyKcal: 400, proteinG: 10, sodiumMg: 700 } },
  ...over,
});

test.describe("처음 온 사람", () => {
  test("컵라면 한 번으로 식판이 나오고, 원하면 기준을 맞추고 장보기까지 이어진다", async ({ page }) => {
    await open(page);
    // 아무것도 저장되지 않았고, 먼저 묻는 것이 없다
    expect(await stored(page)).toBeNull();
    await expect(page.getByTestId("my-records")).toHaveCount(0);
    await expect(page.getByTestId("promise")).toContainText("바쁜 직장인·자취생");
    await expect(page.getByTestId("promise")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "19~29세" })).toHaveCount(0);
    await expect(lids(page).first()).toBeInViewport({ ratio: 1 });
    await shot(page, "01-first");
    await lids(page).first().click();
    const facts = page.getByTestId("product-facts");
    await expect(facts).toContainText("1,550mg");
    await expect(facts).toContainText("501kcal");
    await expect(facts).toBeInViewport({ ratio: 1 });
    await shot(page, "02-picked");
    // 다른 것을 누르지 않아도 「간단히 차려 먹을래」 식판이 나와 있다
    await expect(page.getByTestId("slot-main")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#meal-style-simple")).toHaveAttribute("aria-pressed", "true");
    // 기준을 고르기 전에는 하루 기준에 맞는다고도, 몇 %라고도 하지 않는다
    await expect(page.getByTestId("meal-state")).toHaveAttribute("data-state", "basic");
    await expect(page.getByTestId("meal-state")).toContainText("나이대·성별을 쓰지 않았어요");
    await expect(page.getByTestId("meal-total")).toContainText("mg");
    for (const id of ["eaten-summary", "nutrient-chart", "nutrition-table", "cup-compare"]) await expect(page.getByTestId(id)).toHaveCount(0);
    expect(await page.locator("#product-step").innerText()).not.toMatch(/기준 이내|기준의 \d|참고 기준을 넘|남았어요/);
    await expect(page.getByTestId("reference")).toHaveCount(0);
    await healthy(page);
    await shot(page, "03-product");
    await reference(page);
    await expect(page.getByTestId("eaten-summary")).toContainText("67%");
    await healthy(page);
    await style(page);
    await expect(page.getByTestId("tray")).toBeInViewport();
    await shot(page, "04-tray");
    await page.getByRole("button", { name: /장보기 목록 열기/ }).click();
    await expect(page.getByTestId("shopping-list").getByRole("checkbox").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "식판 이미지 저장" })).toBeVisible();
    // 시키지 않은 것은 남기지 않는다
    expect(await stored(page)).toEqual({ v: 1, recent: ["신라면 큰사발"], reference: null, trays: [], seen: expect.any(Array) });
  });

  test("기본 추천에서도 방식·다시 뽑기·다른 것이 되고, 기준은 하나만 고르면 쓰지 않는다", async ({ page }) => {
    await open(page);
    await lids(page).first().click();
    const main = page.getByTestId("slot-main");
    for (const name of [/조금 요리할래/, /사서 먹을래/, SIMPLE]) {
      await style(page, name);
      const before = await main.textContent();
      await page.getByRole("button", { name: "다시 뽑기", exact: true }).click();
      await expect(main).not.toHaveText(before!);
      const sideName = page.getByTestId("slot-side").locator("p.font-black");
      const [now, side] = [await main.textContent(), await sideName.textContent()];
      await main.getByRole("button", { name: /다른 것/ }).click();
      await expect(main).not.toHaveText(now!);
      await expect(sideName).toHaveText(side!);
      await expect(page.getByTestId("meal-state")).toHaveAttribute("data-state", "basic");
    }
    await openFit(page);
    await page.getByRole("button", { name: "19~29세", exact: true }).click();
    await expect(page.getByTestId("meal-state")).toHaveAttribute("data-state", "basic");
    await expect(page.getByTestId("result")).toHaveCount(0);
    await page.getByRole("button", { name: "여성", exact: true }).click();
    await expect(page.getByTestId("meal-state")).not.toHaveAttribute("data-state", "basic");
    await expect(page.getByTestId("meal-total")).toContainText("하루 기준의");
    // 기준을 지우면 기본 추천으로 돌아온다
    await page.getByTestId("reference-clear").click();
    await expect(page.getByTestId("meal-state")).toHaveAttribute("data-state", "basic");
    await expect(page.getByTestId("fit-toggle")).toBeFocused();
    await expect(page.getByTestId("meal-total")).not.toContainText("%");
  });
});

test("컵라면 29종 모두: 누르면 바로 기본 추천 식판이 나오고, 기준을 고른 뒤에는 그 기준의 식판이 나온다", async ({ page }) => {
  await open(page);
  // PC에서 한 줄만 보이는 동안 가려진 컵도 센다
  const cups = page.getByTestId("ramen-list").locator("button.shelf-item");
  const names = await cups.locator(".shelf-name").allTextContents();
  expect(names).toHaveLength(29);
  for (const personal of [false, true]) {
    if (personal) await reference(page);
    for (const [i, name] of names.entries()) {
      await cups.nth(i).evaluate((b) => (b as HTMLButtonElement).click());
      await expect(page.getByTestId("product-title")).toHaveText(name);
      await expect(page.getByTestId("tray")).toBeVisible();
      const state = await page.getByTestId("meal-state").getAttribute("data-state");
      expect(state === "basic", name).toBe(!personal);
      const total = await page.getByTestId("meal-total").innerText();
      expect(total, name).not.toMatch(/정보 없음|NaN|undefined/);
      expect(total.includes("하루 기준의"), name).toBe(personal);
    }
  }
});

test.describe("컵라면 찾기", () => {
  test("이름과 브랜드, 크기로 찾고, 처음 목록으로 돌아온다", async ({ page }) => {
    await open(page);
    await search(page).fill("불닭");
    await expect(lids(page)).toHaveCount(3);
    await expect(page.getByTestId("search-count")).toContainText("29종 중 3종");
    await page.getByRole("group", { name: "컵 크기" }).getByRole("button", { name: "큰컵", exact: true }).click();
    await expect(lids(page)).toHaveCount(1);
    await shot(page, "05-search");
    await healthy(page);
    await lids(page).first().click();
    await expect(page.getByTestId("product-title")).toHaveText("큰컵 불닭볶음면");
    await page.getByRole("button", { name: "전체 목록 보기" }).click();
    await expect(lids(page)).toHaveCount(29);
    await expect(search(page)).toBeFocused();
    await search(page).fill("팔도");
    for (const text of await lids(page).allInnerTexts()) expect(text).toContain("팔도");
    await page.getByRole("button", { name: "찾는 말 지우기" }).click();
    await expect(lids(page)).toHaveCount(29);
    // 찾은 말은 주소에도 기기에도 남지 않는다
    expect(page.url()).not.toContain("?");
    expect(JSON.stringify(await stored(page))).not.toContain("팔도");
  });

  test("없으면 없다고 하고, 전체 목록으로 돌아가게 한다", async ({ page }) => {
    await open(page);
    await search(page).fill("없는라면<b>");
    const none = page.getByTestId("no-match");
    await expect(none).toContainText("「없는라면<b>」 검색 결과가 없어요");
    await expect(none).toContainText("포장에 적힌 나트륨과 열량");
    await shot(page, "06-no-match");
    await healthy(page);
    await none.getByRole("button", { name: "전체 목록 보기" }).click();
    await expect(lids(page)).toHaveCount(29);
  });
});

test.describe("이번 주 추천에서 빠진 컵라면", () => {
  test("따로 모아 두고, 지난 추천이라고 적고, 계산은 똑같이 한다", async ({ page }) => {
    await withData(page, dropped("2026-12-20"));
    await open(page);
    const past = page.getByRole("region", { name: /이번 주 추천에는 없는 컵라면/ });
    await expect(past.getByRole("button")).toHaveCount(1);
    await expect(past).toContainText("2026-12-20 주에 추천");
    const more = page.getByTestId("shelf-whole");
    if (await more.isVisible()) await more.click();
    await expect(lids(page)).toHaveCount(29);
    await past.scrollIntoViewIfNeeded();
    await shot(page, "07-past-cup");
    await past.getByRole("button").click();
    await expect(page.getByTestId("cup-status")).toContainText("이번 주 AI 추천에는 없어요. 2026-12-20 주에 추천됐어요.");
    await reference(page);
    await style(page);
    await expect(page.getByTestId("tray")).toBeVisible();
    await expect(page.getByTestId("ramen-sources")).toContainText("추천 기록이 없어요");
    await expect(page.locator("main")).not.toContainText("undefined");
    await healthy(page);
  });

  test("지난 추천 기록도 없으면 확인할 수 없다고 한다", async ({ page }) => {
    await withData(page, dropped(null));
    await open(page);
    await search(page).fill("진짬뽕");
    await expect(lids(page)).toContainText("지난 추천 기록 없음");
    await lids(page).first().click();
    await expect(page.getByTestId("cup-status")).toContainText("전에 추천됐는지는 확인할 수 없어요");
  });
});

test.describe("다시 온 사람", () => {
  test("최근 컵라면 한 번으로, 저장한 기준과 먹는 방식의 식판이 바로 나온다", async ({ page }) => {
    await open(page);
    for (const i of [1, 0, 1]) await lids(page).nth(i).click();
    await reference(page);
    await page.getByTestId("remember").check();
    expect((await stored(page)).reference).toEqual({ age: "19-29", sex: "female" });
    // 먹는 방식은 따로 동의한 사람만 남는다
    await style(page, /조금 요리할래/);
    expect((await stored(page)).style).toBeUndefined();
    await page.getByTestId("remember-style").check();
    expect((await stored(page)).style).toBe("cook");
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, 0)); // 새로고침은 보던 자리로 돌아간다
    const recent = page.getByTestId("recent-cups").getByRole("button");
    await expect(recent).toHaveText([/신라면 더 레드/, /신라면 큰사발/]);
    await expect(recent.first()).toBeInViewport({ ratio: 1 });
    await shot(page, "08-return");
    await recent.nth(1).click();
    await expect(page.getByTestId("reference")).toContainText("19~29세 여성 기준");
    await expect(page.getByTestId("eaten-summary")).toContainText("67%");
    await expect(page.locator("#meal-style-cook")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("slot-main")).toBeInViewport({ ratio: 1 });
    // 방식을 바꾸면 기억한 것도 바뀌고, 끄면 지워지지만 보던 식판은 그대로다
    await style(page);
    expect((await stored(page)).style).toBe("simple");
    await page.getByTestId("remember-style").uncheck();
    expect((await stored(page)).style).toBeUndefined();
    await expect(page.locator("#meal-style-simple")).toHaveAttribute("aria-pressed", "true");
    // 바꾸기와 끄기
    await page.getByRole("button", { name: "바꾸기" }).click();
    await page.getByRole("button", { name: "30~49세" }).click();
    expect((await stored(page)).reference).toEqual({ age: "30-49", sex: "female" });
    await page.getByTestId("remember").uncheck();
    expect((await stored(page)).reference).toBeNull();
    await expect(page.getByTestId("result")).toContainText("30~49세 여성 기준");
  });

  test("식판을 저장하고, 다음에 와서 그대로 펼치고, 지운다", async ({ page }) => {
    await open(page);
    await lids(page).first().click();
    await reference(page);
    await style(page);
    const before = await foods(page);
    await page.getByTestId("keep-tray").click();
    await expect(page.getByTestId("keep-note")).toContainText("저장해 뒀어요");
    await expect(page.getByTestId("keep-tray")).toHaveAttribute("aria-pressed", "true");
    await healthy(page);
    await page.reload();
    await page.evaluate(() => window.scrollTo(0, 0));
    const box = page.getByTestId("records-details");
    await expect(box.locator("summary")).toContainText("저장한 식판 1개");
    await box.locator("summary").click();
    await expect(page.getByTestId("saved-tray")).toContainText("지금 자료와 견줘 달라진 것이 없어요");
    await shot(page, "09-saved");
    await healthy(page);
    await page.getByRole("button", { name: /이 식판 펼치기/ }).click();
    // 기준을 저장하지 않았으므로 짐작하지 않고, 견주지 않은 채로 보여 준다
    expect(await foods(page)).toEqual(before);
    await expect(page.locator("#meal-title")).toBeFocused();
    await expect(page.getByTestId("meal-state")).toHaveAttribute("data-state", "basic");
    await reference(page);
    await expect(page.getByTestId("meal-total")).toContainText("하루 기준의");
    expect(await foods(page)).toEqual(before);
    await page.getByTestId("saved-tray").getByRole("button", { name: /지우기/ }).click();
    await expect(page.getByTestId("saved-tray")).toHaveCount(0);
    await expect(page.getByTestId("keep-tray")).toHaveAttribute("aria-pressed", "false");
    expect((await stored(page)).trays).toEqual([]);
  });

  test("주간 자료가 바뀐 뒤: 내 컵라면의 추천 답변 수, 영양값, 추천 여부 변화를 알린다", async ({ page }) => {
    await withStored(page, { v: 1, recent: ["신라면컵", "진짬뽕컵"], reference: null, trays: [tray()] });
    await withData(page, dropped("2026-12-20"));
    await open(page);
    await page.getByTestId("records-details").locator("summary").click();
    const news = page.getByTestId("my-news");
    await expect(news).toContainText("2026-12-20 주와 2026-12-27 주를 견줬어요");
    await expect(news).toContainText("맛이나 건강에 더 좋다는 뜻이 아니에요");
    await expect(news).toContainText(/답변: 6개 중 4개 → 2개/);
    await expect(news).toContainText("나트륨 1,350mg → 1,290mg");
    await expect(news).toContainText("이번 주 AI 추천에는 없어요(2026-12-20 주에 추천)");
    await expect(news).toContainText("이번 주 AI 추천에는 나오지 않았어요");
    await expect(news).not.toContainText("새로 나왔어요");
    // 사라진 메뉴: 다른 메뉴로 채우지 않고 저장할 때의 내용만 보여 준다
    const saved = page.getByTestId("saved-tray");
    await expect(saved).toContainText("「사라진 볶음밥」은 지금 뽑을 수 있는 메뉴에 없어요");
    await expect(saved).toContainText("다시 펼칠 수 없어요");
    await expect(saved.getByRole("button", { name: /펼치기/ })).toHaveCount(0);
    await news.scrollIntoViewIfNeeded();
    await shot(page, "10-my-news");
    await healthy(page);
  });

  test("견줄 지난주 자료가 없으면 변화를 만들지 않는다", async ({ page }) => {
    await withStored(page, { v: 1, recent: ["신라면컵"], reference: null, trays: [] });
    await withData(page, (h) => h.replace(/\\"news\\":\{\\"weekStart.*?\\"low\\":(null|\{[^}]*\})\}/g, '\\"news\\":null'));
    await open(page);
    await page.getByTestId("records-details").locator("summary").click();
    await expect(page.getByTestId("my-news")).toContainText("견줄 지난주 자료가 아직 없어서");
    await expect(page.getByTestId("my-news")).not.toContainText("→");
  });

  test("하나씩 지우고, 모두 지우면 처음 온 것과 같다", async ({ page }) => {
    await withStored(page, { v: 1, recent: ["신라면컵", "없어진 컵라면"], reference: { age: "30-49", sex: "male" }, trays: [], style: "buy" });
    await open(page);
    const gone = page.getByTestId("recent-cups").getByRole("button", { name: /없어진 컵라면/ });
    await expect(gone).toBeDisabled();
    await expect(gone).toContainText("지금 자료에 없음");
    await page.getByTestId("records-details").locator("summary").click();
    await page.getByRole("button", { name: /지우기 ?: 최근 먹은 컵 없어진 컵라면/ }).click();
    await expect(gone).toHaveCount(0);
    await expect(page.getByTestId("records-details")).toContainText("저장해 둔 먹는 방식: 사서 먹을래");
    await page.getByRole("button", { name: /지우기 ?: 저장해 둔 먹는 방식/ }).click();
    expect((await stored(page)).style).toBeUndefined();
    await page.getByRole("button", { name: "기록 모두 지우기" }).click();
    await shot(page, "11-clear");
    await page.getByRole("button", { name: "모두 지우기", exact: true }).click();
    await expect(page.getByTestId("my-records")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    await page.reload();
    await lids(page).first().click();
    await expect(page.getByTestId("meal-state")).toHaveAttribute("data-state", "basic");
    await openFit(page);
    await expect(page.getByTestId("reference").locator('[aria-pressed="true"]')).toHaveCount(0);
  });
});

test.describe("저장이 안 될 때", () => {
  const whole = async (page: Page) => {
    await lids(page).first().click();
    await reference(page);
    await style(page);
    await expect(page.getByTestId("tray")).toBeVisible();
  };

  test("기록이 깨졌으면 알리고 처음처럼 쓰고, 다시 저장된다", async ({ page }) => {
    await withStored(page, "{깨진 기록");
    await open(page);
    await expect(page.getByTestId("keep-notice")).toContainText("읽지 못했어요");
    await shot(page, "12-broken");
    await whole(page);
    await expect(page.getByTestId("error-notice")).toHaveCount(0);
    expect((await stored(page)).recent).toEqual(["신라면 큰사발"]);
  });

  test("일부만 깨졌으면 읽은 것은 살린다", async ({ page }) => {
    await withStored(page, { v: 1, recent: ["신라면컵", 7], reference: { age: "x" }, trays: [{}] });
    await open(page);
    await expect(page.getByTestId("keep-notice")).toContainText("읽지 못한 것은 뺐어요");
    await expect(page.getByTestId("recent-cups").getByRole("button")).toHaveCount(1);
  });

  test("더 새 버전의 기록은 덮어쓰지 않는다", async ({ page }) => {
    const newer = { v: 9, recent: [{ cup: "신라면컵" }] };
    await withStored(page, newer);
    await open(page);
    await whole(page);
    expect(await stored(page)).toEqual(newer);
  });

  test("저장소가 막혀도 끝까지 쓸 수 있고, 저장을 누르면 알려 준다", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get() { throw new DOMException("막힘", "SecurityError"); } });
    });
    await open(page);
    await expect(page.getByTestId("keep-notice")).toHaveCount(0); // 저장하려 하지 않은 사람에게는 말하지 않는다
    await whole(page);
    await page.getByTestId("remember").check();
    await expect(page.getByTestId("remember-note")).toContainText("저장을 막고 있어서");
    await page.getByTestId("keep-tray").click();
    await expect(page.getByTestId("keep-note")).toContainText("화면을 닫으면 사라져요");
    await page.getByTestId("keep-tray").scrollIntoViewIfNeeded();
    await shot(page, "13-blocked");
    await expect(page.getByTestId("error-notice")).toHaveCount(0);
  });

  test("저장 공간이 모자라면 알리고, 지금 화면은 그대로다", async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException("가득 참", "QuotaExceededError"); };
    });
    await open(page);
    await whole(page);
    await page.getByTestId("keep-tray").click();
    await expect(page.getByTestId("keep-note")).toContainText("저장 공간이 모자라서");
    await expect(page.getByTestId("keep-tray")).toHaveAttribute("aria-pressed", "true");
  });

  test("네트워크가 끊겨도 저장한 식판을 펼칠 수 있다", async ({ page, context }) => {
    await open(page);
    await whole(page);
    const before = await foods(page);
    await page.getByTestId("keep-tray").click();
    await page.getByRole("button", { name: "다시 뽑기", exact: true }).click();
    await context.setOffline(true);
    await expect(page.getByTestId("page-status")).toContainText("끊겼어요");
    await page.getByTestId("records-details").locator("summary").click();
    await page.getByRole("button", { name: /이 식판 펼치기/ }).click();
    expect(await foods(page)).toEqual(before);
    await context.setOffline(false);
  });
});
