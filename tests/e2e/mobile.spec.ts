import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { choosePerson } from "./fit";

// 휴대폰 화면의 순서와 이동 거리. 소식이 있는 가상 주(tests/fixtures)와 소식이 없는 실제 데이터에서 모두 돈다
const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

const box = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!;
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const pick = async (page: Page) => {
  await page.getByTestId("ramen-list").getByRole("button").first().click();
  await choosePerson(page);
};
/** 움직임이 끝난 뒤의 스크롤 위치 */
async function settled(page: Page) {
  let last = -1;
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => window.scrollY);
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [150] })
    .toBe(true);
  return last;
}

for (const size of SIZES)
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size });

    test("첫 화면에서 컵라면을 누르면 바로 식판이 나오고, 목록으로 돌아가 바꿀 수 있다", async ({ page }) => {
      await page.goto("/");
      // 스크롤하지 않고 첫 줄의 컵라면을 누를 수 있다. 고르기 전에는 막대가 목록을 가리지 않는다
      await expect(page.getByTestId("ready-notice")).toHaveCount(0);
      await expect(page.getByTestId("cup-bar")).toHaveCount(0);
      for (const i of [0, 1, 2]) await expect(page.getByTestId("ramen-list").getByRole("button").nth(i)).toBeInViewport({ ratio: 1 });
      await page.getByTestId("ramen-list").getByRole("button").first().click();
      // 누르면 고른 컵과 식판이 맨 위에 온다. 막대는 목록으로 돌아왔을 때만 보인다
      await expect(page.getByTestId("product-facts")).toContainText("1,550mg");
      await expect(page.getByTestId("product-title")).toBeInViewport({ ratio: 1 });
      if (size.height < 600) await expect(page.getByTestId("slot-main")).toBeInViewport();
      else await expect(page.getByTestId("slot-main")).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("cup-bar")).toHaveCount(0);
      await page.getByTestId("other-cup").click();
      await expect(page.getByTestId("ramen-list").getByRole("button").first()).toBeFocused();
      await expect(page.getByTestId("ramen-list").getByRole("button").first()).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("cup-bar")).toContainText("나트륨 1,550mg");
      await expect(page.getByTestId("cup-bar")).toContainText("열량 501kcal");
      const bar = await box(page, "cup-bar");
      // 막대는 화면의 1/7을 넘지 않는다
      expect(bar.height).toBeLessThanOrEqual(size.height / 7);

      const cup = page.getByTestId("cup-bar");
      await expect(cup).toContainText("신라면 큰사발");
      await expect(cup).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("profile-done-mobile")).toBeEnabled();
      // 29종이 모두 있고, 크기로 나눠 볼 수 있다
      await expect(page.getByTestId("ramen-list").getByRole("button")).toHaveCount(29);
      await page.getByRole("group", { name: "컵 크기" }).getByRole("button", { name: "작은컵" }).click();
      await expect(page.getByTestId("ramen-list").getByRole("button")).toHaveCount(16);
      await expect(page.getByRole("heading", { name: /작은컵/ })).toBeInViewport();
      // 막대를 누르면 식판으로 가고, 식판이 보이면 막대가 그 위를 덮지 않는다
      await page.getByTestId("profile-done-mobile").click();
      await expect(page.getByTestId("meal-choices")).toBeInViewport({ ratio: 1 });
      await expect(cup).toHaveCount(0);
      expect(await noOverflow(page)).toBe(true);
    });

    test("결과 순서: 컵 → 방식 → 식판 → 내 기준 → 남은 하루 → 차트 → 표 → 챙기기 → 출처 → 발견", async ({ page }) => {
      await page.goto("/");
      await pick(page);
      await page.getByTestId("ramen-list").getByRole("button").first().scrollIntoViewIfNeeded();
      await page.getByTestId("profile-done-mobile").click();
      await expect(page.getByTestId("product-title")).toBeFocused();
      await settled(page);
      // 누른 버튼을 화면에서 잃지 않으면서 식판이 바로 보인다
      const style = page.getByRole("button", { name: /간단히 차려/ });
      await expect(style).toContainText("데워서");
      await style.click();
      await settled(page);
      await expect(style).toBeInViewport({ ratio: 1 });
      // 작은 화면은 보이는 높이로 잰다. 메뉴 이름이 길면 식판이 길어져 비율만 낮아진다(95px은 보통 식판 317px의 30%)
      if (size.height < 600) expect(size.height - (await box(page, "tray")).y).toBeGreaterThanOrEqual(95);
      else await expect(page.getByTestId("tray")).toBeInViewport({ ratio: 0.9 });
      const [b, t] = [(await style.boundingBox())!, await box(page, "tray")];
      expect(t.y - (b.y + b.height)).toBeLessThan(220);

      const tops = [];
      for (const id of ["product-panel", "meal-choices", "tray", "meal-state", "meal-total", "fit-to-me", "eaten-summary", "nutrient-chart", "nutrition-table", "meal-kit", "sources", "cup-compare", "findings"])
        tops.push(await page.getByTestId(id).evaluate((e) => (e.closest("details") ?? e).getBoundingClientRect().top));
      expect(tops).toEqual([...tops].sort((x, y) => x - y));
      expect(await noOverflow(page)).toBe(true);
    });

    test("다시 뽑기와 다른 것을 눌러도 화면과 식판이 제자리에 있다", async ({ page }) => {
      await page.goto("/");
      await pick(page);
      for (const style of [/조금 요리할래/, /간단히 차려/, /사서 먹을래/]) {
        await page.getByTestId("meal-choices").getByRole("button", { name: style }).click();
        const again = page.getByRole("button", { name: "다시 뽑기", exact: true });
        await again.scrollIntoViewIfNeeded();
        const at = await settled(page);
        // 자리는 움직이지 않는 틀(tray-place)로 잰다. 식판은 뽑을 때 한 번 움직였다가 제자리로 돌아온다
        const top = (await box(page, "tray-place")).y;
        for (let i = 0; i < 4; i++) {
          await again.click();
          expect(await page.evaluate(() => window.scrollY)).toBe(at);
          expect((await box(page, "tray-place")).y).toBe(top);
        }
        await expect.poll(async () => (await box(page, "tray")).y).toBe(top);
        // 「다른 것」: 누른 버튼이 손가락 아래에 남는다
        const swap = page.getByTestId("slot-side").getByRole("button", { name: /다른 것/ });
        if (!(await swap.count())) continue;
        await swap.scrollIntoViewIfNeeded();
        const before = await settled(page);
        await swap.click();
        expect(await page.evaluate(() => window.scrollY)).toBe(before);
        expect(await noOverflow(page)).toBe(true);
      }
    });

    test("누르는 곳은 44px 이상이고 글자가 줄바꿈으로 깨지지 않는다", async ({ page }) => {
      await page.goto("/");
      await pick(page);
      for (const style of [/간단히 차려/, /조금 요리할래/]) {
        await page.getByTestId("meal-choices").getByRole("button", { name: style }).click();
        await expect(page.getByTestId("meal-kit")).toBeVisible();
        const small = await page.locator("main").evaluate((main) =>
          [...main.querySelectorAll("button, summary, [role=switch], [data-testid=finding-teaser]")]
            .map((e) => ({ name: e.textContent!.slice(0, 20), h: e.getBoundingClientRect().height }))
            .filter((x) => x.h > 0 && x.h < 43.5),
        );
        expect(small).toEqual([]);
        // 나이대와 「다른 것」은 한 줄
        const broken = await page.locator("main").evaluate((main) =>
          [...main.querySelectorAll("[data-testid=tray] button, fieldset button")]
            .filter((e) => !e.querySelector("svg") && !e.id)
            .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height > 52)
            .map((e) => e.textContent),
        );
        expect(broken).toEqual([]);
        expect(await noOverflow(page)).toBe(true);
      }
      await page.waitForTimeout(600); // 색이 바뀌는 중에는 대비를 재지 않는다
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
    });
  });

test("방식을 고르기 전후로 비교용 표시가 식판에도 보인다", async ({ page }) => {
  await page.goto("/");
  await pick(page);
  await page.getByTestId("ramen-list").getByRole("button", { name: /킹뚜껑/ }).click();
  await page.getByTestId("meal-choices").getByRole("button", { name: /사서 먹을래/ }).click();
  await expect(page.getByTestId("meal-state")).toHaveAttribute("data-fit", "compare");
  await expect(page.getByTestId("tray")).toContainText("비교용 한 끼");
  await expect(page.getByTestId("meal-state")).toContainText("비교용 한 끼");
});
