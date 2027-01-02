import { expect, test, type Page, type Locator } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** 누른 버튼의 색이 바뀌는 중에 대비를 재지 않도록, 전환이 끝난 뒤 검사한다 */
async function violations(page: Page) {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  return (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id);
}

const resultTitle = (page: Page) =>
  page.getByTestId("result").getByRole("heading").first();

/** PC 진열대는 처음에 크기마다 한 줄만 보인다. 모두 펼쳐 둔다(휴대폰에는 이 버튼이 없다) */
const wholeShelf = async (page: Page) => {
  const more = page.getByTestId("shelf-whole");
  if ((await more.isVisible()) && (await more.getAttribute("aria-expanded")) === "false") await more.click();
};

async function setup(page: Page) {
  const step = page.getByTestId("profile-step");
  await page.getByTestId("ramen-list").getByRole("button").first().click();
  await step.getByRole("button", { name: "19~29세" }).click();
  await step.getByRole("button", { name: "여성" }).click();
  await page.getByTestId("profile-done").click();
  // 누르면 바로 결과 제목으로 내려간다
  await expect(resultTitle(page)).toBeFocused();
}

/** 식판 칸의 위치. 화면이 부드럽게 움직이는 중에도 어긋나지 않게 한 번에 잰다 */
const slotBoxes = (tray: Locator, slots: string[]) =>
  tray.evaluate(
    (el, slots) =>
      slots.map((s) => {
        const { x, y, width, height } = el.querySelector(`[data-testid="slot-${s}"]`)!.getBoundingClientRect();
        return { x, y, width, height };
      }),
    slots,
  );

test("결과 틀은 처음부터 보이고, 나이대·성별·컵라면을 고르면 채워진다", async ({
  page,
}) => {
  await page.goto("/");
  // AI 답변에서 찾은 숫자와 센 방법, 질문 링크, 출처
  const insight = page.getByTestId("ai-insight");
  await expect(insight).toContainText("답 18개 중");
  await insight.getByText("답 18개 중").click();
  await expect(insight.getByRole("link")).toHaveCount(3);
  await expect(insight).toContainText("출처: GenRank.com, 2026-12-27 주");
  await expect(page.getByTestId("genrank-sources")).toContainText(
    "출처: GenRank.com",
  );
  // 고르기 전에도 결과 구역의 틀(항목만, 값은 "—")이 보인다
  await expect(page.getByTestId("result-guide")).toContainText(
    "컵라면, 나이대, 성별을",
  );
  await expect(page.getByTestId("nutrient-chart")).toContainText("나트륨");
  await expect(page.getByTestId("rec-placeholder")).toBeVisible();
  const done = page.getByTestId("profile-done");
  const step = page.getByTestId("profile-step");
  // 컵라면을 고르기 전에는 나이대·성별을 묻지 않는다
  await expect(step.getByRole("button", { name: "19~29세" })).toHaveCount(0);
  const lid = page.getByTestId("ramen-list").getByRole("button").first();
  await expect(lid).toContainText("나트륨");
  await lid.click();
  await expect(lid).toHaveAttribute("aria-pressed", "true");
  // 누르자마자 누구에게나 같은 제품 정보가 나오고, 사람 기준은 아직 적용하지 않는다
  await expect(page.getByTestId("product-facts")).toContainText("1,550mg");
  await expect(page.getByTestId("product-facts")).toContainText("501kcal");
  await expect(page.getByTestId("cup-status")).toContainText("누가 먹어도 같은 제품 정보");
  await expect(page.getByTestId("eaten-summary")).toHaveCount(0);
  await expect(done).toBeDisabled();
  await step.getByRole("button", { name: "19~29세" }).click();
  await expect(done).toBeDisabled();
  await step.getByRole("button", { name: "여성" }).click();
  // 다 고르면 누르지 않아도 결과가 채워진다
  await expect(page.getByTestId("eaten-summary")).toContainText("2,300mg");
  await done.click();

  // 다른 페이지로 넘어가지 않고 고르기 화면 아래에 결과가 열린다
  await expect(page.getByTestId("profile-step")).toBeVisible();
  await expect(page.getByTestId("result")).toContainText("19~29세 여성");
  await expect(page.getByTestId("step-title")).toContainText(
    /넉넉|빠듯|남았어요|넘었어요/,
  );
  await expect(page.getByTestId("nutrient-chart")).toContainText("빠듯");
  await expect(page.getByTestId("nutrient-chart")).toContainText("채우는 중");
  await expect(page.getByTestId("step-title")).toBeFocused();
  // 결과가 열린 뒤 나이대를 바꾸면 바로 반영
  await page
    .getByTestId("profile-step")
    .getByRole("button", { name: "30~49세" })
    .click();
  await expect(page.getByTestId("result")).toContainText("30~49세 여성");
  await page
    .getByTestId("profile-step")
    .getByRole("button", { name: "19~29세" })
    .click();

  await expect(page.getByTestId("eaten-summary")).toContainText("2,300mg");
  // 차트: 하루 기준 대비 % (신라면 큰사발 1,550mg ÷ 2,300mg = 67%)
  const chart = page.getByTestId("nutrient-chart");
  await expect(chart).toContainText("67%");
  // GenRank 연결: 고른 라면의 질문·제품 페이지 링크와 측정 주
  const src = page.getByTestId("ramen-sources");
  await expect(src).toContainText("2026-12-27");
  await expect(src).toContainText("컵 크기까지 고른 추천은 아니에요");
  await expect(
    src.getByRole("link", { name: /농심 신라면 순위/ }),
  ).toHaveAttribute(
    "href",
    "https://www.genrank.com/ko-kr/e/%EB%86%8D%EC%8B%AC-%EC%8B%A0%EB%9D%BC%EB%A9%B4",
  );
  await expect(src.getByRole("link").first()).toHaveAttribute(
    "target",
    "_blank",
  );
  const unfold = page.getByTestId("shelf-toggle");
  if (await unfold.isVisible()) await unfold.click(); // PC는 고르면 접히고, 펼치면 질문 출처가 다시 나온다
  await expect(
    page.getByTestId("ramen-questions").getByRole("link").first(),
  ).toHaveAttribute("href", /genrank\.com\/ko-kr\/q\//);
  await expect(
    page
      .getByTestId("genrank-sources")
      .getByRole("link", { name: /라면·간편식/ }),
  ).toHaveAttribute("href", /\/ko-kr\/c\/products-food-instant$/);
  for (const label of [
    "열량",
    "탄수화물",
    "단백질",
    "지방",
    "포화지방",
    "나트륨",
    "당류",
    "식이섬유",
  ])
    await expect(chart).toContainText(label);
  // 식이섬유: 컵라면 DB에 값이 없으면 0g이 아니라 "정보 없음"
  await expect(
    chart.getByRole("listitem").filter({ hasText: "식이섬유" }),
  ).toContainText("정보 없음");
  await expect(
    chart.getByRole("listitem").filter({ hasText: "식이섬유" }),
  ).toContainText("—");
  await page.getByText("표로 자세히 보기").click();
  const table = page.getByTestId("nutrition-table");
  await expect(table).toContainText("2,000kcal");
  await expect(table).toContainText("55g 권장");
  // 표 항목 = 차트 항목
  for (const label of [
    "열량",
    "탄수화물",
    "단백질",
    "지방",
    "포화지방",
    "나트륨",
    "당류",
    "식이섬유",
  ])
    await expect(
      table.getByRole("rowheader", { name: label, exact: true }),
    ).toBeVisible();
  await expect(table).not.toContainText("트랜스지방");
  await expect(table.getByRole("row", { name: /식이섬유/ })).toContainText(
    "정보 없음",
  );
});

test("접근성 자동 검사(axe) — 처음·결과 열림·한 끼", async ({ page }) => {
  await page.goto("/");
  const scan = async () =>
    (await new AxeBuilder({ page }).analyze()).violations.map(
      (v) => `${v.id}: ${v.nodes.length}`,
    );
  await page.getByText("어떻게 찾았나요?").click();
  await page.getByText("답 18개 중").click();
  expect(await scan()).toEqual([]);
  await setup(page);
  expect(await scan()).toEqual([]);
  await expect(page.getByTestId("step-title")).toBeVisible();
  await page.getByRole("button", { name: /조금 요리할래/ }).click();
  await page.getByText("재료 원문").first().click();
  await page.getByText(/만드는 순서/).first().click();
  await page.getByRole("button", { name: /장보기 목록 열기/ }).click();
  expect(await scan()).toEqual([]);
});

test("키보드만으로 끝까지", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("ramen-list").getByRole("button").nth(1).focus();
  await page.keyboard.press("Enter");
  for (const name of ["30~49세", "남성"]) {
    await page.getByRole("button", { name, exact: true }).focus();
    await page.keyboard.press("Enter");
  }
  await page.getByTestId("profile-done").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("step-title")).toBeFocused();
  await expect(page.getByTestId("step-title")).toContainText(
    /넉넉|빠듯|남았어요|넘었어요/,
  );
  const cook = page.getByRole("button", { name: /조금 요리할래/ });
  await cook.focus();
  await page.keyboard.press("Enter");
  await expect(cook).toHaveAttribute("aria-pressed", "true");
  const swap = page
    .getByTestId("slot-main")
    .getByRole("button", { name: /다른 것/ });
  const before = await swap.textContent();
  await swap.focus();
  await page.keyboard.press("Enter");
  await expect(swap).not.toHaveText(before!);
  await expect(swap).toBeFocused();
});

test("컵은 고르면 한 번 열리고, 기다리지 않고 다음으로 간다. 다시 고른 컵은 움직이지 않는다", async ({ page, isMobile }) => {
  await page.goto("/");
  const step = page.getByTestId("profile-step");
  const lids = page.getByTestId("ramen-list").getByRole("button");
  const cup = page.getByTestId("my-cup");
  const next = page.getByTestId(isMobile ? "profile-done-mobile" : "profile-done");
  await lids.first().click();
  // 휴대폰은 하단 막대를 누르면 제품 정보로 간다
  if (isMobile) await next.click();
  await expect(cup).toHaveAttribute("data-opening", "true");
  await expect(cup).toBeInViewport();
  await expect(cup).toHaveAttribute("data-still", "false");
  await step.getByRole("button", { name: "19~29세" }).click();
  await step.getByRole("button", { name: "여성" }).click();
  // 컵이 열리는 것을 기다리지 않는다
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByTestId("profile-done").click();
  await expect(resultTitle(page)).toBeFocused({ timeout: 500 });
  await expect(resultTitle(page)).toBeInViewport({ timeout: 500 });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await lids.nth(1).click();
  await expect(cup).toHaveAttribute("data-opening", "false");
  await cup.scrollIntoViewIfNeeded();
  await expect(cup).toHaveAttribute("data-opening", "true");
  await lids.first().click();
  await expect(cup).toHaveAttribute("data-opening", "true");
  await expect(cup).toHaveAttribute("data-still", "true");
  expect(await cup.evaluate((e) => e.getAnimations({ subtree: true }).filter((x) => x instanceof CSSAnimation).length)).toBe(0);

  // 「다른 컵라면 고르기」는 컵라면만 비우고 나이대·성별은 그대로 둔다
  await page.getByRole("button", { name: "다른 컵라면 고르기" }).click();
  await expect(cup).toContainText("뚜껑을 골라 주세요");
  await expect(lids.and(page.locator('[aria-pressed="true"]'))).toHaveCount(0);
  await lids.nth(2).click();
  await expect(page.getByTestId("eaten-summary")).toBeVisible();
  await expect(page.getByTestId("result")).toContainText("19~29세 여성");
});

test("나이대·성별은 기억하라고 하지 않으면 어디에도 남지 않고, 새로고침하면 비워진다", async ({ page }) => {
  await page.goto("/");
  await setup(page);
  const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  expect(kept).toContain("신라면 큰사발");
  expect(kept).not.toMatch(/female|19-29/);
  expect(page.url()).not.toMatch(/female|19-29/);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("ramen-list").locator('[aria-pressed="true"]')).toHaveCount(0);
  await page.getByTestId("ramen-list").getByRole("button").first().click();
  await expect(page.getByTestId("reference").locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByTestId("eaten-summary")).toHaveCount(0);
});

test("먹는 방식을 고르면 한 끼가 랜덤으로 나오고, 다른 것·다시 뽑기로 바뀐다", async ({
  page,
}) => {
  await page.goto("/");
  await setup(page);
  const tray = page.getByTestId("meal-tray");
  await expect(page.getByTestId("rec-placeholder")).toContainText(
    "먹는 방식을 고르면",
  );
  await expect(tray).toHaveCount(0);

  // 요리: 즉석밥(GenRank) + 레시피 메인 + 국
  await page.getByRole("button", { name: /조금 요리할래/ }).click();
  await expect(tray.getByTestId("info-base")).toContainText("AI 답변");
  await expect(tray.getByTestId("info-base")).toContainText("식약처 DB 「");
  await expect(tray.getByTestId("info-main")).toContainText("식약처 레시피");
  await expect(tray.getByTestId("slot-side")).toBeVisible();
  // 식판: 메인이 위, 밥은 아래 왼쪽, 국은 아래 오른쪽
  const [main, base, side] = await slotBoxes(tray, ["main", "base", "side"]);
  expect(base.y).toBeGreaterThanOrEqual(main.y + main.height);
  expect(Math.abs(base.y - side.y)).toBeLessThan(2);
  expect(side.x).toBeGreaterThanOrEqual(base.x + base.width);
  await tray.getByTestId("info-main").getByText("재료 원문").click();
  await tray.getByText(/만드는 순서/).first().click();
  await expect(
    tray.getByTestId("cook-steps").first().getByRole("listitem").first(),
  ).toBeVisible();
  await expect(page.getByTestId("meal-total")).not.toContainText(
    "기준을 넘어요",
  );

  // 다른 것: 누른 자리만 바뀌고 합계가 다시 계산된다
  const sideName = await tray.getByTestId("slot-side").textContent();
  const mainName = await tray.getByTestId("slot-main").textContent();
  const total = await page.getByTestId("meal-total").textContent();
  await tray
    .getByTestId("slot-main")
    .getByRole("button", { name: /다른 것/ })
    .click();
  await expect(tray.getByTestId("slot-main")).not.toHaveText(mainName!);
  await expect(tray.getByTestId("slot-side")).toHaveText(sideName!);
  await expect(page.getByTestId("meal-total")).not.toHaveText(total!);

  // 다시 뽑기: 메인이 늘 바뀐다
  for (const style of [/조금 요리할래/, /간단히 차려/, /간단히 차려/]) {
    await page.getByRole("button", { name: style }).click();
    const before = await tray.getByTestId("slot-main").textContent();
    await tray.getByRole("button", { name: "다시 뽑기" }).click();
    await expect(tray.getByTestId("slot-main")).not.toHaveText(before!);
  }

  // 사서: 도시락이 밥 자리까지 채운다
  await page.getByRole("button", { name: /사서 먹을래/ }).click();
  await expect(tray.getByTestId("slot-main")).toContainText("밥 + 메인");
  await expect(tray.getByTestId("slot-base")).toHaveCount(0);
  // 밥이 든 메인이면 2칸 식판: 왼쪽 메인, 오른쪽 곁들임
  const [bowl, extra] = await slotBoxes(tray, ["main", "side"]);
  expect(Math.abs(bowl.y - extra.y)).toBeLessThan(2);
  expect(extra.x).toBeGreaterThanOrEqual(bowl.x + bowl.width);
  await expect(tray.getByTestId("info-main")).toContainText("AI 답변");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("한 끼를 고르면 차트에 더해지고, 고르기와 차트(휴대폰은 식판)가 한 화면에 보인다", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await setup(page);
  const chart = page.getByTestId("nutrient-chart");
  const row = (name: string) =>
    chart.getByRole("listitem").filter({ hasText: name });
  await expect(chart).toContainText("컵라면 먹은 뒤 하루 영양");
  const simple = page.getByRole("button", { name: /간단히 차려 먹을래/ });
  await simple.click();
  await expect(chart).toContainText("컵라면에 이 한 끼를 더하면");
  await expect(row("나트륨")).toContainText("67% →");
  // 차트의 합계 % = 한 끼 카드의 합계 %
  const samePercent = async () => {
    const total = await page.getByTestId("meal-total").textContent();
    const percent = total!.match(/나트륨.*기준의 (\d+)%/)![1];
    await expect(row("나트륨")).toContainText(new RegExp(`더하면\\s*${percent}%`));
  };
  await samePercent();
  // 고르기 버튼이 보이는 자리에서 나트륨 막대까지 함께 보인다
  await page
    .getByTestId("meal-choices")
    .evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 80));
  await expect(simple).toBeInViewport({ ratio: 1 });
  if (isMobile) {
    // 휴대폰: 고르기 바로 아래가 식판이고, 차트는 식판 다음이다
    await expect(page.getByTestId("tray")).toBeInViewport({ ratio: 0.8 });
    await row("나트륨").scrollIntoViewIfNeeded();
  }
  await expect(row("나트륨")).toBeInViewport({ ratio: 1 });
  await expect(row("열량")).toBeInViewport({ ratio: 1 });
  // 다시 뽑으면 차트의 음식 이름도 바뀐다
  const names = await page.getByTestId("chart-meal").textContent();
  await page.getByRole("button", { name: "다시 뽑기" }).click();
  await expect(page.getByTestId("chart-meal")).not.toHaveText(names!);
  await samePercent();
  // 레시피에는 당류 값이 없다: 0으로 치지 않고 라면만 보여 준다
  await page.getByRole("button", { name: /조금 요리할래/ }).click();
  await expect(row("당류")).toContainText("한 끼 정보 없음 · 라면만");
  expect(await violations(page)).toEqual([]);
});

test("스크롤하거나 다시 뽑아도 차트는 제자리에 있다(휴대폰은 식판이 제자리)", async ({ page, isMobile }) => {
  await page.goto("/");
  await setup(page);
  await page.getByRole("button", { name: /조금 요리할래/ }).click();
  const top = () =>
    page
      .getByTestId(isMobile ? "tray-place" : "nutrient-chart")
      .evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
  const before = await top();
  await page.getByTestId("meal-total").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(300);
  expect(await top()).toBe(before);
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "다시 뽑기" }).click();
    expect(await top()).toBe(before);
  }
});

/** 휴대폰을 좌우로 세게 흔든 것처럼 센서 값을 보낸다 */
const shakePhone = (page: Page) =>
  page.evaluate(() => {
    for (const x of [20, -20, 20, -20])
      window.dispatchEvent(new DeviceMotionEvent("devicemotion", { acceleration: { x, y: 0, z: 0 } }));
  });

test("휴대폰을 흔들면 다시 뽑고, 끌 수 있고, PC에는 스위치가 없다", async ({ page, isMobile }) => {
  await page.goto("/");
  await setup(page);
  await page.getByRole("button", { name: /조금 요리할래/ }).click();
  const main = page.getByTestId("slot-main");
  const toggle = page.getByRole("switch", { name: /흔들어서 다시 뽑기/ });
  const first = await main.textContent();
  await main.scrollIntoViewIfNeeded();
  await shakePhone(page);
  if (!isMobile) {
    await expect(toggle).toHaveCount(0);
    await expect(main).toHaveText(first!);
    return;
  }
  await expect(main).not.toHaveText(first!);
  await expect(toggle).toBeChecked();
  expect(await violations(page)).toEqual([]);

  await toggle.click();
  await expect(toggle).not.toBeChecked();
  const second = await main.textContent();
  await page.waitForTimeout(1300); // 연달아 흔든 것으로 세지 않는 시간
  await shakePhone(page);
  await expect(main).toHaveText(second!);

  // 한 끼가 화면에 없으면 흔들어도 바뀌지 않는다
  await toggle.click();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await shakePhone(page);
  await expect(main).toHaveText(second!);
});

test("아이폰처럼 허용이 필요하면 켤 때 묻고, 거절하면 알려 준다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.addInitScript(() => {
    const answers = ["denied", "granted"];
    Object.assign(DeviceMotionEvent, { requestPermission: async () => answers.shift() });
  });
  await page.goto("/");
  await setup(page);
  await page.getByRole("button", { name: /조금 요리할래/ }).click();
  const main = page.getByTestId("slot-main");
  const toggle = page.getByRole("switch", { name: /흔들어서 다시 뽑기/ });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(page.getByTestId("meal-tray")).toContainText("허용되지 않아");
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.getByTestId("meal-tray")).not.toContainText("허용되지 않아");
  const before = await main.textContent();
  await shakePhone(page);
  await expect(main).not.toHaveText(before!);
});

test("기준 안에 드는 메뉴가 적거나 없으면 알리고, 되는 방식으로 바꿔 준다", async ({
  page,
}) => {
  await page.goto("/");
  await setup(page); // 신라면 큰사발: 사서는 1개뿐
  await page.getByRole("button", { name: /사서 먹을래/ }).click();
  await expect(page.getByTestId("few-meals")).toContainText("1개뿐");
  const side = await page.getByTestId("slot-side").textContent();
  await page.getByRole("button", { name: "다시 뽑기" }).click();
  await expect(page.getByTestId("slot-side")).not.toHaveText(side!);
  await expect(page.getByTestId("meal-total")).not.toContainText(
    /나트륨.*기준의 1(0[1-9]|[1-9]\d)%/,
  );

  await page
    .getByTestId("ramen-list")
    .getByRole("button", { name: /킹뚜껑/ })
    .click();
  // 상태 B: 사서는 기준 이내가 없어 넘는다고 알리고, 되는 방식을 함께 보여 준다
  const state = page.getByTestId("meal-state");
  await expect(state).toHaveAttribute("data-state", "other-style");
  await expect(state).toContainText("나트륨이 비교적 적은 메뉴");
  await expect(state).toContainText(/참고 기준 2,300mg보다 [\d,]+mg 많아요/);
  // 숫자는 100%에서 자르지 않는다
  await expect(page.getByTestId("meal-total")).toContainText(/나트륨.*기준의 1\d\d%/);
  await expect(page.getByTestId("nutrient-chart").getByRole("listitem").filter({ hasText: "나트륨" })).toContainText(/[\d,]+mg 더 많음/);
  expect(await violations(page)).toEqual([]);
  await state.getByRole("button", { name: /조금 요리할래/ }).click();
  await expect(state).toHaveAttribute("data-state", "within");
  await expect(state).toContainText("하루 참고 기준 이내예요");
  await expect(page.locator("#meal-style-cook")).toBeFocused();
  await expect(page.getByTestId("meal-total")).not.toContainText(
    /나트륨.*기준의 1(0[1-9]|[1-9]\d)%/,
  );

  // 상태 C: 75세 이상 + 큰컵 삼양라면은 어느 방식도 기준 이내가 없다
  await page.getByTestId("profile-step").getByRole("button", { name: "75세 이상" }).click();
  const ramen = (name: RegExp) => page.getByTestId("ramen-list").getByRole("button", { name }).click();
  await ramen(/^큰컵 삼양라면( 110g|$)/);
  await expect(state).toHaveAttribute("data-state", "none-within");
  await expect(state.getByRole("button")).toHaveCount(0);

  // 상태 D: 컵라면만으로 넘는다. 예전 130% 한도로는 결과가 없던 「사서 먹을래」도 나온다
  await ramen(/1963/);
  await expect(page.getByTestId("eaten-summary")).toContainText("105%");
  await expect(page.getByTestId("eaten-summary")).toContainText("91mg 많아요");
  for (const style of [/사서 먹을래/, /간단히 차려/, /조금 요리할래/]) {
    await page.getByTestId("meal-choices").getByRole("button", { name: style }).click();
    await expect(state).toHaveAttribute("data-state", "ramen-over");
    await expect(state).toContainText("컵라면만으로 하루 나트륨 참고 기준을 넘었어요");
    const main = page.getByTestId("slot-main");
    const before = await main.textContent();
    await page.getByRole("button", { name: "다시 뽑기" }).click();
    await expect(main).not.toHaveText(before!);
  }
  await expect(page.getByTestId("no-meal")).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
});

test("청소년에게는 비교로 안내하고, 줄이거나 거르라고 하지 않는다", async ({ page }) => {
  await page.goto("/");
  const step = page.getByTestId("profile-step");
  await wholeShelf(page);
  await page.getByTestId("ramen-list").getByRole("button", { name: /1963/ }).click();
  await step.getByRole("button", { name: "15~18세" }).click();
  await step.getByRole("button", { name: "남성" }).click();
  const note = page.getByTestId("teen-note");
  await expect(note).toContainText("15~18세 남성 집단의 참고값");
  await expect(note).toContainText("끼니를 거르라는 뜻이 아니에요");
  await page.getByRole("button", { name: /사서 먹을래/ }).click();
  await expect(page.getByRole("heading", { name: "이런 한 끼와 비교해 볼까요?" })).toBeVisible();
  await expect(page.getByTestId("meal-state")).toHaveAttribute("data-fit", "compare");
  await expect(page.getByTestId("meal-state")).toContainText("비교용 한 끼");
  // 열량은 상한이 아니라 평균 필요량이다
  await expect(page.getByTestId("nutrient-chart").getByRole("listitem").filter({ hasText: "열량" })).toContainText("평균 필요량 이내");
  const text = (await page.getByTestId("result").innerText()).replace("먹는 양을 줄이거나 끼니를 거르라는 뜻이 아니에요", "");
  expect(text).not.toMatch(/거르|굶|줄이세요|줄여야|먹지 마|참으세요/);
  expect(await violations(page)).toEqual([]);
  // 성인과 어르신에게는 원래 제목
  await step.getByRole("button", { name: "75세 이상" }).click();
  await expect(note).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "이렇게 한 끼 어때요?" })).toBeVisible();
});

test("다른 것: 만족하는 대체가 없으면 비교용이라고 알리고, 다시 뽑으면 기준 이내로 돌아온다", async ({ page }) => {
  await page.goto("/");
  await setup(page); // 신라면 큰사발 + 사서: 기준 이내 메인은 하나뿐
  await page.getByRole("button", { name: /사서 먹을래/ }).click();
  const state = page.getByTestId("meal-state");
  await expect(state).toHaveAttribute("data-fit", "ok");
  const side = await page.getByTestId("slot-side").textContent();
  await page.getByTestId("slot-main").getByRole("button", { name: /다른 것/ }).click();
  await expect(page.getByTestId("slot-side")).toHaveText(side!);
  await expect(state).toHaveAttribute("data-fit", "compare");
  await expect(state).toContainText("이 메뉴로 바꾸면 하루 나트륨 참고 기준을 넘어요");
  // 합계 = 라면 + 메인 + 곁들임
  const na = async (id: string) => Number((await page.getByTestId(id).textContent())!.match(/나트륨 ([\d,]+)mg/)![1].replace(",", ""));
  const total = Number((await page.getByTestId("meal-total").textContent())!.match(/나트륨([\d,]+)mg/)![1].replace(",", ""));
  expect(Math.abs(total - (1550.4 + (await na("slot-main")) + (await na("slot-side"))))).toBeLessThanOrEqual(2);
  await page.getByRole("button", { name: "다시 뽑기" }).click();
  await expect(state).toHaveAttribute("data-fit", "ok");
  expect(await violations(page)).toEqual([]);
});

test("식이섬유: DB에 값이 있는 컵라면은 차트에 나오고, 한 끼에 값이 없으면 라면만 보여 준다", async ({ page }) => {
  await page.goto("/");
  await setup(page);
  await page.getByTestId("ramen-list").getByRole("button", { name: /팔도비빔면컵/ }).click();
  const fiber = page.getByTestId("nutrient-chart").getByRole("listitem").filter({ hasText: "식이섬유" });
  await expect(fiber).toContainText("6g / 20g"); // 100g당 5.2g × 115g
  await expect(fiber).toContainText("30%");
  await page.getByRole("button", { name: /사서 먹을래/ }).click();
  await expect(fiber).toContainText("한 끼 정보 없음 · 라면만");
});

test("첫 화면의 발견: 같은 추천 이름의 큰컵·작은컵과 근거 링크", async ({ page }) => {
  await page.goto("/");
  const box = page.getByTestId("size-finding");
  // 고르기를 밀어내지 않게 목록 아래에 한 줄로 두고, 누르면 근거로 간다
  const teaser = page.getByTestId("finding-teaser");
  await expect(teaser).toContainText("작은컵은 무게 57%, 나트륨은 83%");
  await teaser.click();
  await expect(box).toBeInViewport();
  await expect(page.getByTestId("hero-basis")).toContainText("신라면 큰사발 하나는 19~29세 여성 하루 나트륨 참고 기준의 67%예요");
  await expect(page.getByTestId("hero-basis")).toContainText("1,550mg ÷ 19~29세 여성 하루 기준 2,300mg");
  await expect(box).toContainText("「농심 신라면」 하나");
  await expect(box).toContainText("무게가 큰컵의 57%인데 나트륨은 83%");
  await expect(box).toContainText("큰컵 뒤 5개, 작은컵 뒤 29개");
  await box.getByText("어떻게 찾았나요?").click();
  await expect(box).toContainText("P108-003000400-0866");
  await expect(box).toContainText("GenRank.com 2026-12-27 주");
  await expect(box.getByRole("link", { name: /농심 신라면/ }).first()).toHaveAttribute("href", `https://www.genrank.com/ko-kr/e/${encodeURIComponent("농심-신라면")}`);
  await expect(box.getByRole("link", { name: /저칼로리 라면/ })).toHaveAttribute("href", "https://www.genrank.com/ko-kr/q/food-instant-best-diet-meal");
  expect(await violations(page)).toEqual([]);
});

test("컵만 바꿔 보기: 견줄 컵을 바꾸면 다시 계산하고, 먹은 컵라면은 그대로다", async ({ page }) => {
  await page.goto("/");
  await setup(page);
  await expect(page.getByTestId("cup-note")).toContainText("나트륨은 17% 적어요");
  const box = page.getByTestId("cup-compare");
  const summary = page.getByTestId("compare-summary");
  await expect(box).toContainText("가상 비교 · 먹은 기록은 그대로예요");
  await expect(summary).toContainText("신라면 큰사발 뒤 5개, 신라면컵 뒤 29개");
  await expect(box.getByRole("row", { name: /^나트륨/ })).toContainText("1,550mg1,290mg");
  await expect(box.getByRole("row", { name: /합친 나트륨/ })).toHaveCount(0);
  const eaten = await page.getByTestId("eaten-summary").textContent();

  // 방식을 고르면 지금 한 끼를 두 컵에 똑같이 더한다
  await page.getByRole("button", { name: /간단히 차려/ }).first().click();
  await expect(box.getByRole("row", { name: /합친 나트륨/ })).toBeVisible();
  const total = await page.getByTestId("meal-total").textContent();

  await box.getByLabel("견줄 컵라면").selectOption({ label: "신라면 건면 사발 (작은컵)" });
  await expect(summary).toContainText("신라면 건면 사발 뒤 2개");
  await expect(summary).not.toContainText("이름은 둘 다");
  expect(await page.getByTestId("eaten-summary").textContent()).toBe(eaten);
  expect(await page.getByTestId("meal-total").textContent()).toBe(total);
  await expect(page.getByTestId("ramen-list").getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  await box.getByText("근거와 계산 방법").click();
  await expect(box).toContainText("P108-001000300-0738");
  await expect(box).toContainText("추천한 이름 23개 중");
  expect(await violations(page)).toEqual([]);

  // 먹은 컵라면을 바꾸면 견줄 컵도 그 컵에 맞춰 새로 정한다
  await page.getByTestId("ramen-list").getByRole("button", { name: /신라면 건면/ }).click();
  await expect(page.getByTestId("cup-note")).toContainText("나트륨은 많은 쪽 절반");
  await expect(summary).toContainText("신라면 건면 사발 뒤 2개, 신라면 큰사발 뒤 5개");
  await page.getByTestId("ramen-list").getByRole("button", { name: /너구리/ }).click();
  await expect(page.getByTestId("cup-note")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("새 자료를 가져오지 못한 것이 확인되면 마지막 성공 날짜와 함께 알린다", async ({ page }) => {
  await page.goto("/");
  const notice = page.getByTestId("data-failure");
  await expect(notice).toContainText("새로운 자료를 가져오지 못해 마지막으로 확인된 데이터를 표시하고 있어요.");
  await expect(notice).toContainText("마지막 성공: 2026년 12월 30일 16:27");
  await expect(page.getByTestId("data-overdue")).toHaveCount(0);
  // 안내가 나온 상태에서도 상세 페이지가 접근성 검사를 통과한다
  await page.goto("/ramen");
  await page.locator("main a[href^='/ramen/']").first().click();
  await expect(page).toHaveURL(/\/ramen\/.+/);
  await expect(page.getByRole("main").getByTestId("data-failure")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test.describe("컵 그림·본문·차트의 나트륨 비율이 같다", () => {
  /** 세 곳의 숫자와 국물 높이. 숫자가 그림 밖으로 나가지 않는지도 잰다 */
  const read = (page: Page) =>
    page.getByTestId("result").evaluate((root) => {
      const svg = root.querySelector(".noodle-bg svg")!;
      const number = [...svg.querySelectorAll("text")].find((t) => t.textContent!.endsWith("%"))!;
      const [n, s] = [number.getBoundingClientRect(), svg.getBoundingClientRect()];
      const row = [...root.querySelectorAll("[data-testid=nutrient-chart] li")].find((li) => li.textContent!.startsWith("나트륨"))!;
      return {
        cup: number.textContent,
        body: root.querySelector("[data-testid=eaten-summary]")!.textContent!.match(/나트륨은 (\d+%)/)![1],
        chart: row.querySelector(".font-black")!.textContent,
        soupTop: Number(svg.querySelector('rect[fill="#ffb300"]')!.getAttribute("y")),
        inside: n.left > s.left && n.right < s.right && n.top > s.top && n.bottom < s.bottom,
      };
    });
  const choose = async (page: Page, age: string, sex: string, cup: RegExp) => {
    const step = page.getByTestId("profile-step");
    await wholeShelf(page);
    await page.getByTestId("ramen-list").getByRole("button", { name: cup }).first().click();
    await step.getByRole("button", { name: age }).click();
    await step.getByRole("button", { name: sex, exact: true }).click();
  };

  for (const width of [320, 360, 390, 430, 1280])
    test(`${width}px: 75세 이상 여성과 삼양1963 큰컵은 세 곳 모두 105%이고, 국물은 100%에서 멈춘다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      await choose(page, "75세 이상", "여성", /삼양1963/);
      await expect(page.getByTestId("eaten-summary")).toContainText("(1,891mg / 1,800mg)");
      expect(await read(page)).toEqual({ cup: "105%", body: "105%", chart: "105%", soupTop: 86, inside: true });
      // 한 끼를 더해도 그림과 본문은 컵라면 1개의 비율이다
      await page.getByRole("button", { name: /간단히 차려/ }).click();
      await expect(page.getByTestId("tray")).toBeVisible();
      expect(await read(page)).toMatchObject({ cup: "105%", body: "105%", soupTop: 86 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

  test("모든 나이대·성별에서 세 곳이 같고, 100% 아래에서는 국물이 비율만큼 찬다", async ({ page }) => {
    await page.goto("/");
    let [under, over] = [0, 0];
    for (const age of ["12~14세", "15~18세", "19~29세", "30~49세", "50~64세", "65~74세", "75세 이상"])
      for (const sex of ["여성", "남성"])
        for (const cup of [/삼양1963/, /신라면 큰사발/]) {
          await choose(page, age, sex, cup);
          const r = await read(page);
          const label = `${age} ${sex} ${cup}`;
          expect([r.cup, r.chart], label).toEqual([r.body, r.body]);
          const percent = parseInt(r.body);
          if (percent > 100) {
            over++;
            expect(r.soupTop, label).toBe(86);
          } else {
            under++;
            // 반올림한 숫자와 견주므로 0.5%(0.77)까지 차이 날 수 있다
            expect(Math.abs(r.soupTop - (240 - 1.54 * percent)), label).toBeLessThanOrEqual(0.771);
          }
        }
    expect(under).toBeGreaterThan(0);
    expect(over).toBeGreaterThan(0);
  });
});
