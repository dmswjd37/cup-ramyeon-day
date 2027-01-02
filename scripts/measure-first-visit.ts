/**
 * 처음 온 사람과 다시 온 사람이 식판을 보기까지의 누름 횟수, 식판이 나오는 시간, 나온 식판이 화면에 보이는지를 잰다.
 * 사용: npx tsx scripts/measure-first-visit.ts <before|after> <주소>  → reports/first-visit-<before|after>.json, reports/screens/first-visit/
 * before는 나이대·성별·먹는 방식을 고른 뒤 식판이 나오던 화면(커밋 623151d)의 순서대로 누른다.
 * 시간은 마지막으로 누른 때부터 식판이 그려진 다음 화면까지다. 휴대폰 크기는 CPU를 4배 느리게 하고, 5번 재서 가운데 값을 적는다.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Locator, type Page } from "@playwright/test";

const [mode, url] = process.argv.slice(2) as ["before" | "after", string];
const SIZES = [[360, 740], [390, 844], [1024, 768], [1280, 720], [1440, 900], [1920, 1080]] as const;
const DIR = "reports/screens/first-visit";
const RUNS = 5;

const open = async (page: Page) => {
  await page.goto(url);
  await page.getByTestId("ready-notice").waitFor({ state: "detached" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
};
/** 누르고, 식판이 그려진 다음 화면까지의 시간(ms) */
const timed = async (page: Page, at: Locator) => {
  await page.evaluate(() => {
    const w = window as unknown as { shown: Promise<number> };
    w.shown = new Promise((done) =>
      document.addEventListener("click", async () => {
        const from = performance.now();
        while (!document.querySelector("[data-testid=tray]")) await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        done(Math.round(performance.now() - from));
      }, { capture: true, once: true }),
    );
  });
  await at.click();
  return page.evaluate(() => (window as unknown as { shown: Promise<number> }).shown);
};
const seen = (page: Page) =>
  page.evaluate(() => {
    const r = document.querySelector("[data-testid=tray]")!.getBoundingClientRect();
    return Math.round((Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 64)) / r.height) * 100);
  });

async function visit(page: Page, first: Locator, known: boolean) {
  const small = page.viewportSize()!.width < 1024;
  const steps: string[] = [];
  let ms = 0;
  const tap = async (name: string, at: Locator, last = false) => {
    steps.push(name);
    if (last) ms = await timed(page, at);
    else await at.click();
  };
  if (mode === "after") await tap("컵라면", first, true);
  else {
    await tap("컵라면", first);
    if (small) await tap("다음 끼니 고르기", page.getByTestId("profile-done-mobile"));
    if (!known) {
      await tap("나이대", page.getByRole("button", { name: "19~29세", exact: true }));
      await tap("성별", page.getByRole("button", { name: "여성", exact: true }));
    }
    if (!small) await tap("다음 끼니 고르기", page.getByTestId("profile-done"));
    await tap("먹는 방식", page.getByTestId("meal-choices").getByRole("button", { name: /간단히 차려/ }), true);
  }
  await page.waitForTimeout(900);
  return { clicks: steps.length, steps, ms, trayVisible: await seen(page) };
}
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];

(async () => {
  mkdirSync(DIR, { recursive: true });
  const browser = await chromium.launch();
  const out: Record<string, unknown> = {};
  // 시간을 재므로 한 크기씩 한다
  for (const [width, height] of SIZES) {
    const mobile = width < 1024;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: "ko-KR" });
    const page = await context.newPage();
    if (mobile) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const shot = (name: string) => page.screenshot({ path: `${DIR}/${mode}-${name}-${width}.jpg`, type: "jpeg", quality: 82, scale: "css" });
    const lid = page.getByTestId("ramen-list").getByRole("button").first();
    const times: number[] = [];
    let fresh!: Awaited<ReturnType<typeof visit>>;
    for (let i = 0; i < RUNS; i++) {
      await open(page);
      if (i) {
        await page.evaluate(() => localStorage.clear());
        await open(page);
      } else await shot("first");
      fresh = await visit(page, lid, false);
      times.push(fresh.ms);
    }
    await shot("tray");
    // 다시 온 사람: 기준(나중 화면은 먹는 방식도)을 저장해 두었다
    await page.evaluate(
      (after) => localStorage.setItem("cup-ramyeon-day", JSON.stringify({ v: 1, recent: ["신라면컵"], reference: { age: "19-29", sex: "female" }, trays: [], ...(after && { style: "simple" }) })),
      mode === "after",
    );
    await open(page);
    await shot("return");
    const again = await visit(page, page.getByTestId("recent-cups").getByRole("button").first(), true);
    await shot("return-tray");
    out[`${width}x${height}`] = { fresh: { ...fresh, ms: middle(times) }, again, overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth) };
    console.log(`${width}x${height}`, JSON.stringify(out[`${width}x${height}`]));
    await context.close();
  }
  await browser.close();
  writeFileSync(`reports/first-visit-${mode}.json`, `${JSON.stringify(out, null, 2)}\n`);
})();
