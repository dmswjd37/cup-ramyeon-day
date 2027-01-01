import { expect, test, type Page } from "@playwright/test";

// 흔들기 안내와 식판이 바뀌는 효과. PC에서는 버튼 안내만, 휴대폰에서는 센서 상태별 안내까지 본다
const pick = async (page: Page, style = /조금 요리할래/) => {
  await page.goto("/");
  const step = page.getByTestId("profile-step");
  await step.getByRole("button", { name: "19~29세" }).click();
  await step.getByRole("button", { name: "여성" }).click();
  await page.getByTestId("ramen-list").getByRole("button").first().click();
  await page.getByTestId("meal-choices").getByRole("button", { name: style }).click();
  await expect(page.getByTestId("tray")).toBeVisible();
};
const hint = (page: Page) => page.getByTestId("draw-hint");
const notice = (page: Page) => page.getByTestId("draw-notice");
const main = (page: Page) => page.getByTestId("slot-main");
const again = (page: Page) => page.getByRole("button", { name: "다시 뽑기", exact: true });
/** 센서 값 보내기. 기본은 세게 한 번 흔들기, 0이면 가만히 있는 값 */
const motion = (page: Page, xs = [20, -20, 20, -20]) =>
  page.evaluate((xs) => {
    for (const x of xs) {
      const e = new Event("devicemotion");
      Object.defineProperty(e, "acceleration", { value: { x, y: 0, z: 0 } });
      window.dispatchEvent(e);
    }
  }, xs);
/** 센서가 있는 기기처럼. answers가 있으면 아이폰처럼 허용을 묻는다 */
const sensor = (page: Page, answers?: string[]) =>
  page.addInitScript((answers) => {
    if (typeof DeviceMotionEvent === "undefined") Object.assign(window, { DeviceMotionEvent: class {} });
    Object.defineProperty(DeviceMotionEvent, "requestPermission", {
      configurable: true,
      value: answers && (() => new Promise((done) => setTimeout(() => done(answers.shift()), 300))),
    });
  }, answers);
/** 방식을 고른 뒤의 부드러운 스크롤이 끝날 때까지 */
const still = async (page: Page) => {
  let last = -1;
  await expect
    .poll(async () => {
      const now = await page.evaluate(() => window.scrollY);
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [150] })
    .toBe(true);
};
/** 식판을 움직인 시간(ms)을 차례로 적어 둔다. 짧은 움직임이 끝난 뒤에 봐도 놓치지 않는다 */
const recordMoves = (page: Page) =>
  page.addInitScript(() => {
    const moves: number[] = [];
    Object.assign(window, { moves });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this.matches("[data-testid=tray]")) moves.push((options as KeyframeAnimationOptions).duration as number);
      return animate.call(this, frames, options);
    };
  });
const moves = (page: Page) => page.evaluate(() => (window as unknown as { moves: number[] }).moves);
/** 지금 움직이는 중인 것 */
const moving = (page: Page) => page.getByTestId("tray").evaluate((el) => el.getAnimations().length);

test("센서가 없으면 다시 뽑기 버튼을 안내하고, 누르면 바뀐 것을 잠깐 알린다", async ({ page }) => {
  await recordMoves(page);
  await page.addInitScript(() => void delete (window as Partial<Window & { DeviceMotionEvent: unknown }>).DeviceMotionEvent);
  await pick(page);
  await still(page);
  await expect(hint(page)).toContainText("「다시 뽑기」를 누르면 새 식판이 나와요");
  // 방식을 고른 것만으로는 알리지 않는다
  await expect(notice(page)).toBeEmpty();
  const [before, chart] = [await main(page).textContent(), await page.getByTestId("chart-meal").textContent()];
  const place = () => page.evaluate(() => [window.scrollY, document.querySelector("[data-testid=tray-place]")!.getBoundingClientRect().top]);
  await again(page).focus();
  const at = await place();
  await page.keyboard.press("Enter");
  expect(await moves(page)).toEqual([320]);
  await expect(notice(page)).toContainText("새 식판이 나왔어요!");
  await expect(main(page)).not.toHaveText(before!);
  await expect(page.getByTestId("chart-meal")).not.toHaveText(chart!);
  // 낭독기에는 새 메뉴 이름까지. 차트의 이름과 같다
  const names = (await page.getByTestId("chart-meal").textContent())!.split(" + ");
  for (const n of names) await expect(notice(page)).toContainText(n);
  // 알림이 나와도 화면과 식판 자리가 그대로다
  expect(await place()).toEqual(at);
  await expect(again(page)).toBeFocused();
  await expect(notice(page)).toBeEmpty({ timeout: 4000 });
  // 먼저 있던 그림은 남지 않는다
  for (const s of ["main", "base", "side"]) await expect(page.getByTestId(`slot-${s}`).locator("svg")).toHaveCount(1);
});

for (const width of [320, 360, 390, 1280])
  test(`${width}px: 알림이 다시 뽑기 버튼과 식판을 가리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const style of [/간단히/, /조금 요리할래/]) {
      await pick(page, style);
      await still(page);
      await page.getByTestId("tray-place").evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 300, behavior: "instant" }));
      await again(page).click();
      const pill = notice(page).getByText("새 식판이 나왔어요!");
      await expect(pill).toBeVisible();
      await page.waitForTimeout(450); // 나타나는 움직임이 끝난 뒤
      const [n, b, t, h] = await Promise.all([pill, again(page), page.getByTestId("tray-place"), page.locator("#meal-title")].map(async (l) => (await l.boundingBox())!));
      expect(n.x + n.width).toBeLessThanOrEqual(b.x - 8);
      expect(n.y + n.height).toBeLessThanOrEqual(t.y);
      expect(n.y).toBeGreaterThanOrEqual(h.y + h.height - 1);
      // 안내 문구와 겹쳐 보이지 않고, 알림이 끝나면 다시 나온다
      await expect(hint(page)).toHaveCSS("opacity", "0");
      await expect(hint(page)).toHaveCSS("opacity", "1", { timeout: 4000 });
    }
  });

test("연달아 눌러도 마지막 식판, 차트, 알림이 같고 그림이 겹쳐 남지 않는다", async ({ page }) => {
  await pick(page);
  await again(page).evaluate((b) => {
    for (let i = 0; i < 8; i++) setTimeout(() => (b as HTMLButtonElement).click(), i * 60);
  });
  await page.waitForTimeout(1000);
  const names = (await page.getByTestId("chart-meal").textContent())!.split(" + ");
  for (const n of names) await expect(page.getByTestId("tray")).toContainText(n);
  for (const n of names) await expect(notice(page)).toContainText(n);
  for (const s of ["main", "base", "side"]) await expect(page.getByTestId(`slot-${s}`).locator("svg")).toHaveCount(1);
  expect(await moving(page)).toBe(0);
});

test("방식을 바꾸거나 한 칸만 바꾸면 새 식판 알림을 띄우지 않는다", async ({ page }) => {
  await pick(page);
  await again(page).click();
  await expect(notice(page)).toContainText("새 식판");
  await page.getByTestId("slot-side").getByRole("button", { name: /다른 것/ }).click();
  await expect(notice(page)).toBeEmpty({ timeout: 300 });
  await page.getByTestId("meal-choices").getByRole("button", { name: /간단히/ }).click();
  await expect(page.getByTestId("slot-base")).toHaveCount(0);
  await expect(notice(page)).toBeEmpty();
});

test("흔들면 식판이 한 번 움직이고 한 번만 바뀐다. 계속 흔들어도 연달아 뽑지 않는다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await recordMoves(page);
  await sensor(page);
  await pick(page);
  await still(page);
  const top = () => page.getByTestId("tray-place").evaluate((e) => e.getBoundingClientRect().top);
  const before = await top();
  await motion(page, [0]);
  await expect(hint(page)).toContainText("휴대폰을 좌우로 흔들어 새 식판을 뽑아보세요!");
  // 센서가 확인돼 안내가 바뀌어도 식판은 제자리
  expect(await top()).toBe(before);
  // 약하게 움직이면 그대로
  const first = await main(page).textContent();
  await motion(page, [6, -6, 6, -6]);
  await expect(main(page)).toHaveText(first!);
  await expect(notice(page)).toBeEmpty();

  await page.evaluate(() => {
    const log: string[] = [];
    Object.assign(window, { log });
    new MutationObserver(() => {
      const n = document.querySelector("[data-testid=chart-meal]")!.textContent!;
      if (log.at(-1) !== n) log.push(n);
    }).observe(document.querySelector("[data-testid=chart-meal]")!, { childList: true, characterData: true, subtree: true });
  });
  await motion(page);
  await expect(notice(page)).toContainText("새 식판이 나왔어요!");
  // 0.6초 동안 계속 흔들기
  for (let i = 0; i < 6; i++) {
    await motion(page);
    await page.waitForTimeout(100);
  }
  expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toHaveLength(1);
  expect(await moves(page)).toEqual([420]);
  expect(await top()).toBe(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("차트를 보던 중에 흔들어도 새 식판 알림이 화면 안에 보인다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await sensor(page);
  await pick(page);
  await still(page);
  await motion(page);
  await expect(notice(page).getByText("새 식판이 나왔어요!")).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(1300); // 연달아 흔든 것으로 세지 않는 시간
  await page.getByTestId("nutrient-chart").evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY, behavior: "instant" }));
  const names = await page.getByTestId("chart-meal").textContent();
  await motion(page);
  await expect(page.getByTestId("chart-meal")).not.toHaveText(names!);
  await expect(page.getByTestId("tray")).not.toBeInViewport();
  await expect(notice(page).getByText("새 식판이 나왔어요!")).toBeInViewport({ ratio: 1 });
});

test("장보기를 체크하면 흔들기를 멈췄다고 알리고, 식판도 알림도 그대로다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await sensor(page);
  await pick(page);
  await motion(page, [0]);
  await page.getByRole("button", { name: /장보기 목록/ }).click();
  const box = page.getByTestId("meal-kit").getByRole("checkbox").first();
  await box.check();
  await expect(hint(page)).toContainText("장보기 목록을 체크해 둬서 흔들기를 잠시 멈췄어요");
  const kept = await page.getByTestId("tray").textContent();
  await motion(page);
  await expect(page.getByTestId("tray")).toHaveText(kept!);
  await expect(notice(page)).toBeEmpty();
  await expect(box).toBeChecked();
  await box.uncheck();
  await expect(hint(page)).toContainText("좌우로 흔들어");
  await page.waitForTimeout(1300); // 연달아 흔든 것으로 세지 않는 시간
  await motion(page);
  await expect(page.getByTestId("tray")).not.toHaveText(kept!);
});

test("허용이 필요한 기기: 안내를 눌러 묻고, 거절·허용 상태를 그대로 알린다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await sensor(page, ["denied", "granted"]);
  await pick(page);
  // 허용 전에는 흔들면 된다고 하지 않는다
  await expect(hint(page)).toContainText("눌러서 허용하면");
  await expect(hint(page)).not.toContainText("뽑아보세요");
  await hint(page).click();
  await expect(hint(page)).toContainText("허용할지 묻고 있어요");
  await expect(hint(page)).toContainText("허용되지 않았어요. 「다시 뽑기」를 눌러 주세요");
  const toggle = page.getByRole("switch", { name: /흔들어서 다시 뽑기/ });
  await expect(toggle).toBeFocused();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(hint(page)).toContainText("좌우로 흔들어");
  const before = await main(page).textContent();
  await motion(page);
  await expect(main(page)).not.toHaveText(before!);
  await toggle.click();
  await expect(hint(page)).toContainText("흔들기를 꺼 뒀어요");
});

test("허용했는데 센서 값이 오지 않으면 흔들라고 하지 않고 버튼을 안내한다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await sensor(page, ["granted"]);
  await pick(page);
  await still(page);
  const top = () => page.getByTestId("tray-place").evaluate((e) => e.getBoundingClientRect().top);
  const before = await top();
  await hint(page).click();
  await expect(hint(page)).toContainText("센서 값이 들어오지 않아요. 「다시 뽑기」");
  // 늦게라도 값이 오면 다시 흔들기를 안내한다
  await motion(page, [0]);
  await expect(hint(page)).toContainText("좌우로 흔들어");
  expect(await top()).toBe(before);
});

test.describe("움직임 줄이기", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("식판과 그림은 움직이지 않고, 메뉴와 알림은 바뀐다", async ({ page }) => {
    await pick(page);
    const before = await main(page).textContent();
    await again(page).click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expect(main(page)).not.toHaveText(before!);
    await expect(notice(page)).toContainText("새 식판이 나왔어요!");
    await expect(notice(page)).toBeEmpty({ timeout: 4000 });
    // 먼저 있던 그림이 겹쳐 보이지 않는다
    expect(await main(page).locator("svg").evaluateAll((list) => list.filter((e) => getComputedStyle(e.parentElement!).opacity !== "0").length)).toBe(1);
  });
});
