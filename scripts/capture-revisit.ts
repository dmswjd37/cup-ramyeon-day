/**
 * 「이번 주 새 한 끼」와 「지난번과 다른 한 끼」의 전후 화면(360·390·430px)을 찍고, 첫 줄 컵·식판이 보이는 정도와 누름 횟수를 잰다.
 * 사용: npx tsx scripts/capture-revisit.ts <before|after> <주소>  → reports/screens/revisit/, 결과는 화면에 출력
 * before는 커밋 0bb7bf9의 화면이다. 크기마다 따로 열어 한꺼번에 찍는다(시간은 재지 않는다).
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const [mode, url] = process.argv.slice(2) as ["before" | "after", string];
const SIZES = [[360, 740], [390, 844], [430, 932]] as const;
const DIR = "reports/screens/revisit";

const open = async (page: Page) => {
  await page.goto(url);
  await page.getByTestId("ready-notice").waitFor({ state: "detached" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
};
/** 화면에 보이는 비율(%) */
const visible = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect();
    return Math.round((Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height) * 100);
  }, selector);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);

(async () => {
  mkdirSync(DIR, { recursive: true });
  const browser = await chromium.launch();
  await Promise.all(
    SIZES.map(async ([width, height]) => {
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: "ko-KR" });
      const page = await context.newPage();
      const shot = (name: string) => page.screenshot({ path: `${DIR}/${mode}-${name}-${width}.jpg`, type: "jpeg", quality: 82, scale: "css" });
      const main = () => page.getByTestId("slot-main").locator("p.font-black").innerText();
      const lids = page.getByTestId("ramen-list").getByRole("button");
      await open(page);
      await shot("first");
      const firstRow = await lids.evaluateAll((all) => all.slice(0, 3).every((e) => e.getBoundingClientRect().bottom <= innerHeight));
      await lids.first().click();
      await page.getByTestId("tray").waitFor();
      await page.waitForTimeout(900);
      const tray = await visible(page, "[data-testid=tray]");
      await shot("tray");
      await page.getByTestId(mode === "after" ? "fresh-meal" : "keep-tray").evaluate((e) => e.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(300);
      await shot("below");
      const before = await main();
      // 다음 방문: 같은 기기로 다시 열어 최근 컵을 누른다
      await page.evaluate(() => scrollTo(0, 0));
      await open(page);
      await page.evaluate(() => scrollTo(0, 0));
      await shot("return");
      await page.getByTestId("recent-cups").getByRole("button").first().click();
      await page.getByTestId("tray").waitFor();
      await page.waitForTimeout(900);
      await shot("return-tray");
      console.log(`${width}x${height}`, JSON.stringify({ firstRow, clicks: 1, trayVisible: tray, returnTrayVisible: await visible(page, "[data-testid=tray]"), before, again: await main(), overflow: await overflow(page) }));
      await context.close();
    }),
  );
  await browser.close();
})();
