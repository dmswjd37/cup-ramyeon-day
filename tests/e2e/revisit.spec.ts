/** 「이번 주 새 한 끼」와 「지난번과 다른 한 끼」. 첫 방문은 그대로 컵라면 한 번이다 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const KEY = "cup-ramyeon-day";
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.getByTestId("ready-notice")).toHaveCount(0);
};
const lids = (page: Page) => page.getByTestId("ramen-list").getByRole("button");
const mainName = (page: Page) => page.getByTestId("slot-main").locator("p.font-black").innerText();
const stored = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
const healthy = async (page: Page) => {
  await page.waitForTimeout(300);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
};
/** 새 메뉴가 없는 주: 첫 화면에 실린 데이터에서만 뺀다 */
const withoutFresh = (page: Page) =>
  page.route((url) => url.pathname === "/" && !url.search, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const next = html.replace(/\\"fresh\\":\{.*?\}\]\}\]\}/g, '\\"fresh\\":null');
    expect(next, "바꿀 데이터를 찾지 못함").not.toBe(html);
    await route.fulfill({ response, body: next });
  });

for (const [width, height] of [[360, 740], [390, 844], [430, 932]] as const)
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    test("컵 한 번으로 식판이 나오고, 새 한 끼는 그 아래에서 근거와 바뀔 방식을 먼저 보여 준다", async ({ page }) => {
      await open(page);
      await expect(page.getByTestId("fresh-meal")).toHaveCount(0);
      for (const i of [0, 1, 2]) await expect(lids(page).nth(i)).toBeInViewport({ ratio: 1 });
      await lids(page).first().click();
      await expect(page.getByTestId("slot-main")).toBeInViewport({ ratio: 1 });
      await expect(page.locator("#meal-title")).toHaveText("이렇게 한 끼 어때요?");
      const card = page.getByTestId("fresh-meal");
      const [tray, box] = [(await page.getByTestId("tray").boundingBox())!, (await card.boundingBox())!];
      expect(box.y).toBeGreaterThan(tray.y + tray.height);
      await expect(card).toContainText("직전 3주(2026-12-06~2026-12-20) 답변 18개 중 0개");
      await expect(card).toContainText("AI 답변 6개 중 1개가 추천");
      await expect(card).toContainText("「편의점 도시락 맛있는 거 추천해 줘」");
      await expect(card.getByRole("link").first()).toHaveAttribute("href", /^https:\/\/www\.genrank\.com\/ko-kr\/q\//);
      await expect(card.getByTestId("fresh-style-change")).toHaveText("누르면 먹는 방식이 「간단히 차려 먹을래」에서 「사서 먹을래」로 바뀌어요.");
      await healthy(page);
      const serve = card.getByRole("button", { name: /이 메뉴로 차리기/ });
      const name = (await serve.innerText()).split(":").at(-1)!.trim();
      expect((await serve.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await serve.click();
      expect(await mainName(page)).toBe(name);
      await expect(page.locator("#meal-style-buy")).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByTestId("slot-main")).toBeInViewport();
      await expect(page.locator("#meal-title")).toBeFocused();
      await expect(card.getByTestId("fresh-on-tray")).toBeVisible();
      await expect(card.getByTestId("fresh-style-change")).toHaveCount(0);
      await healthy(page);
    });

    test("다시 오면 다른 메인이 나오고, 첫 화면에는 줄이 늘지 않는다", async ({ page }) => {
      await open(page);
      await lids(page).first().click();
      const names = [await mainName(page)];
      for (let visit = 0; visit < 5; visit++) {
        await open(page);
        await page.evaluate(() => scrollTo(0, 0));
        const recent = page.getByTestId("recent-cups").getByRole("button").first();
        await expect(recent).toBeInViewport({ ratio: 1 });
        await expect(lids(page).first()).toBeInViewport({ ratio: 1 });
        await expect(page.getByTestId("seen-record")).toBeHidden();
        await recent.click();
        await expect(page.locator("#meal-title")).toHaveText("지난번과 다른 한 끼예요");
        names.push(await mainName(page));
      }
      expect(new Set(names).size).toBe(names.length);
      await healthy(page);
    });
  });

test("새 메뉴가 없는 주에는 영역이 없고 나머지는 그대로다", async ({ page }) => {
  await withoutFresh(page);
  await open(page);
  await lids(page).first().click();
  await expect(page.getByTestId("tray")).toBeVisible();
  await page.locator("#meal-style-buy").click();
  await expect(page.getByTestId("tray")).toBeVisible();
  await expect(page.getByTestId("fresh-meal")).toHaveCount(0);
  await expect(page.getByTestId("error-notice")).toHaveCount(0);
});

test("새 한 끼를 차려도 저장해 둔 먹는 방식은 바뀌지 않는다", async ({ page }) => {
  await open(page);
  await lids(page).first().click();
  await page.getByTestId("remember-style").check();
  await page.getByTestId("fresh-meal").getByRole("button", { name: /이 메뉴로 차리기/ }).click();
  await expect(page.locator("#meal-style-buy")).toHaveAttribute("aria-pressed", "true");
  expect((await stored(page)).style).toBe("simple");
  await expect(page.getByTestId("remember-style")).not.toBeChecked();
});

test("본 메뉴는 먹은 컵과 따로 남고, 따로 지우거나 모두 지울 수 있다", async ({ page }) => {
  await open(page);
  await lids(page).first().click();
  await page.getByRole("button", { name: "다시 뽑기", exact: true }).click();
  await expect.poll(async () => (await stored(page)).seen?.length).toBe(2);
  expect((await stored(page)).recent).toEqual(["신라면 큰사발"]);
  await open(page);
  await page.getByTestId("records-details").locator("summary").click();
  const row = page.getByTestId("seen-record");
  await expect(row).toContainText("식판에서 본 메뉴 2가지");
  await expect(row).toContainText("먹은 기록이 아니에요");
  await healthy(page);
  await row.getByRole("button", { name: /지우기/ }).click();
  await expect(row).toHaveCount(0);
  expect(await stored(page)).toEqual({ v: 1, recent: ["신라면 큰사발"], reference: null, trays: [] });
  await page.getByRole("button", { name: "기록 모두 지우기" }).click();
  await page.getByRole("button", { name: "모두 지우기", exact: true }).click();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});
