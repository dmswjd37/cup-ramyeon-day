/** PC 첫 화면의 진열대: 질문별 보기, 가격표, 고른 뒤 접기. 휴대폰에는 나오지 않는다 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SIZES = [[1024, 768], [1280, 720], [1440, 900], [1920, 1080]] as const;
const lids = (page: Page) => page.getByTestId("ramen-list").getByRole("button");
const ask = (page: Page, name: RegExp | string) => page.getByTestId("question-filter").getByRole("button", { name });
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.getByTestId("ready-notice")).toHaveCount(0);
};
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const [width, height] of SIZES)
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height } });

    test("첫 줄을 바로 누를 수 있고, 고르면 제품 정보와 식판이 한 화면에 나온다", async ({ page }) => {
      await open(page);
      const columns = width < 1280 ? 6 : width < 1700 ? 8 : 10;
      for (let i = 0; i < columns; i++) await expect(lids(page).nth(i)).toBeInViewport({ ratio: 1 });
      // 처음에는 크기마다 꽉 찬 한 줄만 놓는다
      const tops = await page.locator('.shelf[data-large="true"] button:visible').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(tops).toHaveLength(columns);
      expect(new Set(tops).size).toBe(1);
      expect(await fits(page)).toBe(true);
      await lids(page).first().click();
      await expect(page.getByTestId("product-facts")).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("meal-choices")).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("tray")).toBeInViewport({ ratio: 0.95 });
      // 높이 900px까지는 밥이 따로인 3칸 식판이 나오면 진열대는 위로 올라간다. 2칸 식판이면 찾기 줄까지 함께 보인다
      if (height > 900 || !(await page.getByTestId("slot-base").count())) await expect(page.getByTestId("shelf-toggle")).toBeInViewport({ ratio: 1 });
      expect(await fits(page)).toBe(true);
    });
  });

test("질문을 고르면 그 질문에서 추천된 컵만 나오고, 가격표와 설명이 그 질문의 수로 바뀐다", async ({ page }) => {
  await open(page);
  const shin = lids(page).filter({ hasText: "신라면 큰사발" });
  await expect(page.locator(".shelf-group")).toContainText(/출처: GenRank\.com.*2026-12-27 주 측정/);
  await expect(page.getByTestId("question-basis")).toContainText("더하지 않았어요");
  await expect(shin.getByTestId("price-tag")).toContainText("맛있는 라면·간편식");
  await expect(shin.getByTestId("price-tag")).toContainText("AI 답변 6개 중 6개");
  await ask(page, /인기 매운 라면/).click();
  await expect(lids(page)).toHaveCount(13);
  await expect(shin.getByTestId("price-tag")).toContainText("AI 답변 6개 중 2개");
  await expect(page.getByTestId("question-basis")).toContainText("「요즘 제일 인기 많은 매운 라면 추천해 줘」");
  for (const tag of await page.getByTestId("price-tag").all()) await expect(tag).toHaveAttribute("data-question", "food-instant-best-spicy-ramen");
  await page.waitForTimeout(300);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  // 찾기, 크기와 함께 쓴다
  await page.getByRole("group", { name: "컵 크기" }).getByRole("button", { name: "큰컵" }).click();
  await page.getByRole("textbox", { name: /이름으로 찾기/ }).fill("불닭");
  await expect(lids(page)).toHaveCount(1);
  await page.getByRole("button", { name: "전체 목록 보기" }).click();
  await expect(ask(page, "모든 질문")).toHaveAttribute("aria-pressed", "true");
  await expect(lids(page)).toHaveCount(29);
  await page.getByTestId("shelf-whole").click();
  await expect(lids(page)).toHaveCount(16);
  await page.getByTestId("shelf-whole").click();
  await expect(lids(page)).toHaveCount(29);
});

test("지난 측정과 답변 수가 달라진 컵은 가격표에 같은 질문의 앞뒤 수를 적고, 새로 추천된 컵을 표시한다", async ({ page }) => {
  await open(page);
  await page.getByTestId("shelf-whole").click();
  await expect(lids(page).filter({ has: page.getByTestId("new-cup") })).toHaveText([/진짬뽕컵/]);
  await ask(page, /인기 매운/).click();
  const changes = page.getByTestId("tag-change");
  await expect(changes.first()).toBeVisible();
  for (const tag of await page.getByTestId("price-tag").filter({ has: changes }).all()) {
    const text = await tag.innerText();
    const [, now] = text.match(/개 중 (\d+)개/)!;
    expect(text).toMatch(new RegExp(`지난번 \\d+개 → ${now}개`));
  }
});

test("고른 뒤에도 접힌 진열대에서 찾고, 옆으로 넘기고, 펼쳐서 바꿀 수 있다", async ({ page }) => {
  await open(page);
  await lids(page).first().click();
  const unit = page.getByTestId("cup-picker");
  await expect(unit).toHaveAttribute("data-folded", "true");
  await expect(page.getByTestId("question-filter")).toHaveCount(0);
  await expect(lids(page).first()).toBeFocused();
  await expect(page.getByTestId("cup-mentions")).toContainText("「가장 맛있는 라면과 간편식은?」");
  await page.waitForTimeout(300);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  // 넘기기
  await expect(lids(page).nth(12)).not.toBeInViewport();
  await page.getByRole("button", { name: "뒤쪽 컵라면 보기" }).click();
  await expect(lids(page).nth(12)).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "앞쪽 컵라면 보기" }).click();
  await expect(lids(page).first()).toBeInViewport({ ratio: 1 });
  // 찾기
  await page.getByRole("textbox", { name: /이름으로 찾기/ }).fill("너구리");
  await lids(page).click();
  await expect(page.getByTestId("product-title")).toHaveText("너구리 큰사발");
  await expect(unit).toHaveAttribute("data-folded", "true");
  await page.getByRole("button", { name: "전체 목록 보기" }).click();
  // 고른 컵이 접힌 줄에서 보인다
  await expect(lids(page).and(page.locator('[aria-pressed="true"]'))).toBeInViewport({ ratio: 1 });
  // 펼쳐서 아래쪽 컵으로 바꾸면 다시 접히고 제품 정보가 보인다
  await page.getByTestId("shelf-toggle").click();
  await expect(unit).toHaveAttribute("data-folded", "false");
  await expect(lids(page)).toHaveCount(29);
  await lids(page).last().click();
  await expect(unit).toHaveAttribute("data-folded", "true");
  await expect(page.getByTestId("product-facts")).toBeInViewport({ ratio: 1 });
});

test("휴대폰과 태블릿 세로에는 진열대 도구가 나오지 않고 목록은 그대로다", async ({ page }) => {
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    await expect(page.getByTestId("question-filter")).toBeHidden();
    await expect(page.getByTestId("shelf-whole")).toBeHidden();
    await expect(page.getByTestId("price-tag").first()).toBeHidden();
    await expect(lids(page)).toHaveCount(29);
    await lids(page).first().click();
    await expect(page.getByTestId("shelf-toggle")).toBeHidden();
    await expect(page.getByTestId("cup-mentions")).toBeHidden();
    await expect(lids(page)).toHaveCount(29);
  }
});
