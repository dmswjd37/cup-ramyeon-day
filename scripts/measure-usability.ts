/**
 * 첫 화면에서 식판까지 걸리는 클릭, 스크롤, 기다리는 시간을 잰다.
 * 사용: npx tsx scripts/measure-usability.ts <before|after> <주소>
 * before는 나이대부터 고르던 화면(커밋 728f366), after는 컵라면부터 고르는 화면의 순서대로 누른다.
 * 결과: reports/usability-<before|after>.json, reports/screens/usability/<before|after>-*.jpg
 *
 * 스크롤: 누를 곳이 보이지 않을 때 그 버튼이 다 보일 만큼만 직접 내린 거리(hand)와, 화면이 스스로 옮겨 간 거리(auto)를 나눠 적는다.
 * after는 커밋 623151d까지의 화면용이다. 그 뒤로는 누르는 순서가 달라져 scripts/measure-first-visit.ts를 쓴다.
 */
import { writeFileSync } from "node:fs";
import { chromium, type Locator, type Page } from "@playwright/test";

const [mode, url] = process.argv.slice(2) as ["before" | "after", string];
const SIZES = [[320, 568], [360, 740], [390, 844], [430, 932], [1280, 800]] as const;
const HEADER = 64;
const FAR = "팔도 킹뚜껑";

/** 머리글과 하단 막대를 뺀, 실제로 보이는 높이의 아래 끝 */
const bottomOf = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector("[data-testid=cup-bar]")?.getBoundingClientRect();
    return bar?.height ? bar.top : innerHeight;
  });
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
async function settled(page: Page) {
  let last = -1;
  for (let same = 0; same < 3; ) {
    const now = await scrollY(page);
    same = now === last ? same + 1 : 0;
    last = now;
    await page.waitForTimeout(60);
  }
  return last;
}

function recorder(page: Page) {
  const log = { clicks: 0, hand: 0, auto: 0, steps: [] as string[] };
  /** 보일 때까지 직접 내린다 */
  const reach = async (at: Locator) => {
    const box = (await at.boundingBox())!;
    const low = await bottomOf(page);
    const by = box.y + Math.min(box.height, low - HEADER) > low ? box.y + Math.min(box.height, low - HEADER) - low : box.y < HEADER ? box.y - HEADER : 0;
    if (!by) return 0;
    await page.evaluate((y) => window.scrollBy({ top: y, behavior: "instant" }), Math.ceil(by));
    log.hand += Math.abs(Math.ceil(by));
    await settled(page);
    return Math.ceil(by);
  };
  const tap = async (name: string, at: Locator) => {
    const by = await reach(at);
    const from = await scrollY(page);
    await at.click();
    log.clicks++;
    await page.waitForTimeout(80);
    return { by, done: async () => {
      const auto = Math.abs((await settled(page)) - from);
      log.auto += auto;
      log.steps.push(`${name}${by ? ` (직접 ${by}px)` : ""}${auto ? ` (자동 ${auto}px)` : ""}`);
    } };
  };
  return { log, reach, tap };
}

async function visit(page: Page, cup: string | null, again: boolean) {
  const { log, reach, tap } = recorder(page);
  const list = page.getByTestId("ramen-list").getByRole("button");
  const lid = cup ? list.filter({ hasText: cup }) : list.first();
  const age = page.getByRole("button", { name: "19~29세", exact: true });
  const sex = page.getByRole("button", { name: "여성", exact: true });
  const style = page.getByTestId("meal-choices").getByRole("button", { name: /간단히 차려/ });
  const small = page.viewportSize()!.width < 1024;
  const next = page.getByTestId(small ? "profile-done-mobile" : "profile-done");
  let nutrition = 0;
  let wait = 0;
  const go = async (name: string) => {
    const t = Date.now();
    const s = await tap(name, next);
    // 누른 뒤 옮겨 갈 곳에 초점이 갈 때까지
    await page.waitForFunction(() => document.activeElement?.matches("[data-testid=step-title], [data-testid=product-title]"), null, { polling: "raf" });
    wait += Date.now() - t;
    await s.done();
  };
  if (mode === "before") {
    await (await tap("나이대", age)).done();
    await (await tap("성별", sex)).done();
    await (await tap("컵라면", lid)).done();
    // 나트륨과 열량이 함께 나오는 곳
    const at = await scrollY(page);
    nutrition = await reach(page.getByTestId("my-cup").locator("xpath=following-sibling::div[1]"));
    log.hand -= Math.abs(nutrition);
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), at);
    await go("결과 보기");
  } else {
    await (await tap("컵라면", lid)).done();
    const facts = page.getByTestId(small ? "cup-bar" : "product-facts");
    if (!(await facts.innerText()).includes("kcal")) throw new Error("영양정보가 보이지 않음");
    nutrition = small ? 0 : await reach(facts);
    if (small) await go("다음 끼니 고르기");
    if (!again) {
      await (await tap("나이대", age)).done();
      await (await tap("성별", sex)).done();
    }
    // PC는 하단 막대가 없고 제품 정보 안의 버튼을 누른다
    if (!small) await go("다음 끼니 고르기");
  }
  const s = await tap("먹는 방식", style);
  const tray = page.getByTestId("tray");
  await tray.waitFor();
  await s.done();
  const look = await reach(tray);
  if (look) log.steps.push(`식판 보기 (직접 ${look}px)`);
  return { clicks: log.clicks, hand: log.hand, auto: log.auto, total: log.hand + log.auto, nutritionScroll: nutrition, waitMs: wait, steps: log.steps };
}

(async () => {
  const browser = await chromium.launch();
  const out: Record<string, unknown> = {};
  await Promise.all(
    SIZES.map(async ([width, height]) => {
      const mobile = width < 1024;
      const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, locale: "ko-KR" });
      const page = await context.newPage();
      const open = async () => {
        await page.goto(url);
        await page.getByTestId("ready-notice").waitFor({ state: "detached" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(200);
      };
      const shot = (name: string) => page.screenshot({ path: `reports/screens/usability/${mode}-${name}-${width}.jpg`, type: "jpeg", quality: 80, scale: "css" });
      await open();
      await shot("first");
      const low = await bottomOf(page);
      const boxes = await page.getByTestId("ramen-list").getByRole("button").evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => [r.top, r.bottom]));
      const first = { cups: boxes.filter(([t, b]) => t >= HEADER && b <= low).length, scrollToFirstCup: Math.max(0, Math.ceil(boxes[0][1] - low)), pageHeight: await page.evaluate(() => document.documentElement.scrollHeight) };
      const newcomer = await visit(page, null, false);
      await shot("tray");
      await page.evaluate(() => localStorage.clear());
      await open();
      const far = await visit(page, FAR, false);
      // 재방문: 나중 화면에서는 나이대와 성별을 기억해 둔 사람
      if (mode === "after") {
        await page.getByTestId("remember").check();
        await page.waitForTimeout(100);
      }
      await open();
      await shot("return");
      const returning = await visit(page, null, true);
      out[`${width}x${height}`] = { first, newcomer, far, returning };
      await context.close();
    }),
  );
  await browser.close();
  const sorted = Object.fromEntries(SIZES.map(([w, h]) => [`${w}x${h}`, out[`${w}x${h}`]]));
  writeFileSync(`reports/usability-${mode}.json`, `${JSON.stringify(sorted, null, 2)}\n`);
  for (const [k, v] of Object.entries(sorted)) console.log(k, JSON.stringify(v));
})();
