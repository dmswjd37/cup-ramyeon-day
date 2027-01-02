/**
 * 첫 화면과 컵라면을 고른 직후의 화면(after는 질문별 보기와 모두 보기도)을 찍고, 스크롤 없이 누를 수 있는 컵 수를 센다.
 * 사용: npx tsx scripts/capture-pc-shelf.ts <before|after> <주소>  → reports/screens/pc-shelf/
 * 커밋 623151d까지의 화면용이다. 그 뒤의 화면은 scripts/measure-first-visit.ts가 찍는다.
 */
import { chromium } from "@playwright/test";

const [mode, url] = process.argv.slice(2);
const SIZES = [[1024, 768], [1280, 720], [1440, 900], [1920, 1080], [390, 844]] as const;

(async () => {
  const browser = await chromium.launch();
  await Promise.all(
    SIZES.map(async ([width, height]) => {
      const mobile = width < 1024;
      const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: "ko-KR" });
      const shot = (name: string) => page.screenshot({ path: `reports/screens/pc-shelf/${mode}-${name}-${width}.jpg`, type: "jpeg", quality: 82, scale: "css" });
      await page.goto(url);
      await page.getByTestId("ready-notice").waitFor({ state: "detached" });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      await shot("first");
      const lids = page.getByTestId("ramen-list").getByRole("button");
      const cups = await lids.evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top >= 64 && r.bottom <= innerHeight).length);
      if (mode === "after" && !mobile) {
        // 질문별 보기와 모두 보기
        await page.getByTestId("question-filter").getByRole("button", { name: /저칼로리/ }).click();
        await shot("question");
        await page.getByRole("button", { name: "전체 목록 보기" }).click();
        await page.screenshot({ path: `reports/screens/pc-shelf/after-whole-${width}.jpg`, type: "jpeg", quality: 82, fullPage: true, clip: { x: 0, y: 0, width, height: 1700 } });
        await page.reload();
        await page.getByTestId("ready-notice").waitFor({ state: "detached" });
      }
      await lids.first().click();
      await page.waitForTimeout(1500);
      await shot("picked");
      const seen = await page.evaluate(() => {
        const r = document.querySelector("[data-testid=profile-done]")!.getBoundingClientRect();
        return { done: r.bottom <= innerHeight, scrollY: Math.round(scrollY), overflow: document.documentElement.scrollWidth > innerWidth };
      });
      console.log(`${width}x${height}`, JSON.stringify({ cups, ...seen }));
      await page.close();
    }),
  );
  await browser.close();
})();
