/**
 * GenRank 수치와 원문 링크가 함께 있는 자리의 전후 화면을 찍는다(PC 1440px, 휴대폰 390px).
 * 사용: npx tsx scripts/capture-genrank-links.ts <before|after> <실제 데이터 주소> <고정 데이터 주소> [폴더]  → reports/screens/genrank-links/
 * 주간 변화는 견줄 이전 주가 있는 고정 데이터(tests/fixtures)로만 나온다. before는 커밋 b32c330의 화면이다.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, type Locator, type Page } from "@playwright/test";
import type { AppData } from "../src/lib/plan/types";

const [mode, live, fixture] = process.argv.slice(2) as ["before" | "after", string, string];
const DIR = process.argv[5] ?? "reports/screens/genrank-links";
const data = JSON.parse(readFileSync("src/data/app-data.json", "utf8")) as AppData;
const SPICY = "food-instant-best-spicy-ramen";

type Shot = [name: string, take: (page: Page, save: (target: Page | Locator) => Promise<unknown>) => Promise<void>];
const home = async (page: Page, url: string) => {
  await page.goto(url);
  await page.getByTestId("ready-notice").waitFor({ state: "detached" });
};
const section = (page: Page, title: RegExp) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: title }) }).last();
const openNews = async (page: Page) => {
  await home(page, fixture);
  await page.getByTestId("week-news").locator("summary").first().click();
};

const COMMON: Shot[] = [
  ["result", async (page, save) => { await home(page, live); await page.getByTestId("ramen-list").getByRole("button").filter({ hasText: "진라면컵 매운맛" }).click(); await page.getByTestId("meal-state").evaluate((e) => e.scrollIntoView({ block: "center" })); await page.waitForTimeout(900); await save(page); }],
  ["news", async (page, save) => { await openNews(page); await save(page.getByTestId("week-news")); }],
  ["tray", async (page, save) => { await home(page, live); await page.getByTestId("ramen-list").getByRole("button").filter({ hasText: "진라면컵 매운맛" }).click(); await save(page.getByTestId("sources")); }],
  ["finding", async (page, save) => { await home(page, live); await page.getByTestId("size-finding").locator("summary").click(); await save(page.getByTestId("size-finding")); }],
  ["question", async (page, save) => { await page.goto(`${live}/questions/${SPICY}`); await save(section(page, /이어진 컵라면/)); }],
  ["category", async (page, save) => { await page.goto(`${live}/categories/products-food-instant`); await save(section(page, /이 카테고리의 질문/)); }],
  ["brand", async (page, save) => { await page.goto(`${live}/brands/${encodeURIComponent(data.brands[0].slug)}`); await save(section(page, /AI 답변에 나온/)); }],
];
const PC: Shot[] = [
  ["shelf", async (page, save) => { await home(page, live); await save(page); }],
  ["shelf-change", async (page, save) => { await home(page, fixture); await page.getByTestId("question-filter").getByRole("button", { name: /인기 매운/ }).click(); await page.waitForTimeout(300); await save(page); }],
  ["cup", async (page, save) => { await home(page, live); await page.getByTestId("ramen-list").getByRole("button").filter({ hasText: "진라면컵 매운맛" }).click(); await save(page.getByTestId("cup-mentions")); }],
];

(async () => {
  mkdirSync(DIR, { recursive: true });
  const browser = await chromium.launch();
  const jobs = [
    { width: 1440, height: 900, shots: [...PC, ...COMMON] },
    { width: 390, height: 844, shots: COMMON },
  ].flatMap(({ shots, ...viewport }) => shots.map((shot) => ({ viewport, shot })));
  await Promise.all(
    jobs.map(async ({ viewport, shot: [name, take] }) => {
      const phone = viewport.width < 1024;
      const context = await browser.newContext({ viewport, isMobile: phone, hasTouch: phone, locale: "ko-KR" });
      const page = await context.newPage();
      await take(page, async (target) => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(700);
        await target.screenshot({ path: `${DIR}/${mode}-${name}-${viewport.width}.jpg`, type: "jpeg", quality: 82, scale: "css" });
      });
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) console.log(`가로 넘침: ${name} ${viewport.width}`);
      await context.close();
    }),
  );
  await browser.close();
  console.log(`${jobs.length}장`);
})();
