import { expect, test, type APIRequestContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { allPaths, brandPages, categoryPages, cupSlug, cupsWithPage, pagePath, questionPages, startWithCup } from "@/lib/pages/catalog";
import { freshOffers } from "@/lib/plan/fresh";
import { hasNews } from "@/lib/plan/news";
import type { AppData } from "@/lib/plan/types";
import type { RefreshStatus } from "@/lib/refresh/types";
import { choosePerson } from "./fit";

// 매주 바뀌는 데이터라 기대하는 값도 지금 공개하는 데이터에서 읽는다
const data = JSON.parse(readFileSync("src/data/app-data.json", "utf8")) as AppData;
const status = JSON.parse(readFileSync("src/data/refresh-status.json", "utf8")) as RefreshStatus;
const cup = data.products[data.ramen[0]];
const mg = (n: number) => `${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 }).format(n)}mg`;

const enc = encodeURIComponent;
const SAMPLES = [
  pagePath.cup(cup),
  pagePath.cup(cupsWithPage(data).at(-1)!),
  "/ramen",
  ...(["brand", "family"] as const).flatMap((k) => brandPages(data).find((b) => b.kind === k) ?? []).map((b) => pagePath.brand(b.slug)),
  pagePath.question(questionPages(data)[0].slug),
  pagePath.category(categoryPages(data)[0].key),
];

async function sitemapPaths(request: APIRequestContext) {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
}
const pick = (html: string, re: RegExp) => html.match(re)?.[1] ?? "";

test("sitemap의 모든 페이지: 200, 고유한 제목·설명, 대표 주소, 공유 이미지, 첫 HTML에 내용", async ({ request }, info) => {
  test.skip(info.project.name !== "live-desktop", "화면 크기와 상관없는 검사");
  test.setTimeout(90_000);
  const urls = await sitemapPaths(request);
  expect(urls.map((u) => u.pathname).sort()).toEqual(allPaths(data).sort());
  const seen = await Promise.all(
    urls.map(async (u) => {
      const res = await request.get(u.pathname);
      expect(res.status(), u.pathname).toBe(200);
      const html = (await res.text()).replace(/<!-- -->/g, "");
      const canonical = pick(html, /<link rel="canonical" href="([^"]+)"/);
      expect(canonical.replace(/\/$/, "")).toBe(u.href.replace(/\/$/, ""));
      expect(html).not.toMatch(/<meta name="robots"[^>]*noindex/);
      const h1 = pick(html, /<h1[^>]*>([\s\S]*?)<\/h1>/).replace(/<[^>]+>/g, "");
      expect(h1.length, u.pathname).toBeGreaterThan(1);
      expect(html).toContain(`${data.weekStart} 주`);
      // 추천 데이터를 보여 주는 페이지마다 GenRank 원문으로 가는 링크가 있다
      expect(html, u.pathname).toMatch(/href="https:\/\/www\.genrank\.com\/ko-kr\/[qec]\//);
      const image = new URL(pick(html, /<meta property="og:image" content="([^"]+)"/).replace(/&amp;/g, "&"));
      const img = await request.get(image.pathname + image.search);
      expect(img.status(), image.pathname).toBe(200);
      expect(img.headers()["content-type"]).toBe("image/png");
      const png = await img.body();
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
      return { title: pick(html, /<title>([^<]+)</), og: pick(html, /<meta property="og:title" content="([^"]+)"/), description: pick(html, /<meta name="description" content="([^"]+)"/), png: png.toString("base64") };
    }),
  );
  for (const key of ["title", "og", "description", "png"] as const) {
    expect(seen.every((s) => s[key].length > 0)).toBe(true);
    expect(new Set(seen.map((s) => s[key])).size, key).toBe(seen.length);
  }
});

test("첫 HTML에 영양값과 출처가 들어 있다(자바스크립트 없이)", async ({ request }) => {
  const html = (await (await request.get(SAMPLES[0])).text()).replace(/<!-- -->/g, "");
  for (const t of [cup.name, mg(cup.nutrition!.perPackage!.sodiumMg!), cup.nutrition!.foodCode, `${cup.nutrition!.updatedAt} 수정`, data.questions[cup.mentions[0].slug].text, `https://www.genrank.com/ko-kr/e/${enc(cup.genrank[0].slug)}`]) expect(html).toContain(t);
});

test("없는 주소는 404이고 색인되지 않는다", async ({ request, page }) => {
  for (const path of [`/ramen/${enc("없는-컵")}`, "/brands/none", "/questions/none", "/categories/none", "/none", "/ramen/none/opengraph-image"]) expect((await request.get(path)).status(), path).toBe(404);
  await page.goto("/questions/none");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "컵라면 모두 보기" })).toBeVisible();
});

test("robots.txt는 색인을 허용하고 sitemap을 알려 준다", async ({ request }) => {
  const text = await (await request.get("/robots.txt")).text();
  expect(text).toContain("Allow: /");
  expect(text).not.toContain("Disallow");
  expect(text).toMatch(/Sitemap: https?:\/\/[^/]+\/sitemap\.xml/);
});

test("개별 페이지: 접근성, 가로 넘침 없음, 안쪽 링크가 모두 열린다", async ({ page, request }) => {
  test.setTimeout(60_000);
  const inside = new Set<string>();
  for (const path of SAMPLES) {
    await page.goto(path);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id), path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    for (const href of await page.locator("main a[href^='/']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("#")[0]))) inside.add(href);
  }
  const known = new Set((await sitemapPaths(request)).map((u) => u.pathname));
  for (const href of inside) expect(known.has(href), href).toBe(true);
});

test("첫 화면에서 모든 페이지로 이어진다", async ({ page, request }) => {
  await page.goto("/");
  const found = new Set(await page.getByTestId("page-links").getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")!)));
  await page.goto("/ramen");
  for (const href of await page.locator("main a[href^='/']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) found.add(href);
  for (const u of await sitemapPaths(request)) expect(found.has(u.pathname), u.pathname).toBe(true);
});

test("상세 페이지에서 컵을 고른 채 첫 화면으로 가고, 주소·요청에 남지 않는다", async ({ page }) => {
  const sent: string[] = [];
  // 상세 페이지를 여는 요청이 끝난 뒤, 넘어가기를 누른 다음에 보내는 것만 본다
  await page.goto(pagePath.cup(cup), { waitUntil: "networkidle" });
  page.on("request", (r) => sent.push(decodeURIComponent(`${r.url()} ${r.headers().referer ?? ""} ${r.postData() ?? ""}`)));
  const start = page.getByTestId("start-with-cup");
  await start.focus();
  await page.keyboard.press("Enter");
  const chosen = page.getByTestId("ramen-list").getByRole("button", { pressed: true });
  await expect(chosen).toContainText(cup.name);
  await expect(page.getByTestId("arrived")).toContainText(new RegExp(`「${cup.name}」[을를] 골라 두었어요`));
  await expect(page).toHaveURL(/\/$/);
  await choosePerson(page);
  await expect(page.getByTestId("eaten-summary")).toContainText(mg(cup.nutrition!.perPackage!.sodiumMg!));
  await expect(page).toHaveURL(/\/$/);
  expect(sent.filter((s) => ["cup=", cup.name, cupSlug(cup), "19-29", "female"].some((x) => s.includes(x)))).toEqual([]);
  // 기기에는 고른 컵라면 이름과, 먹은 기록과 따로 둔 본 메뉴만 남는다
  expect(await page.evaluate(() => JSON.parse(localStorage["cup-ramyeon-day"]))).toEqual({ v: 1, recent: [cup.name], reference: null, trays: [], seen: expect.any(Array) });
  expect(await page.evaluate(() => sessionStorage.length + document.cookie.length)).toBe(0);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  // 다른 컵라면 고르기와 새로고침은 고른 컵을 비운다
  await page.getByTestId("try-another").getByRole("button").click();
  await expect(chosen).toHaveCount(0);
  await expect(page.getByTestId("arrived")).toHaveCount(0);
  await page.goto(startWithCup(cup));
  await expect(page).toHaveURL(/\/$/); // 주소에서 컵이 지워진 뒤에 새로고침해야 한다
  await page.reload();
  await expect(page.getByTestId("ready-notice")).toHaveCount(0);
  await expect(chosen).toHaveCount(0);
});

test("목록에 없는 컵으로 오면 알려 주고, 직접 고를 수 있다", async ({ page }) => {
  await page.goto(`/#cup=${enc("없는컵")}`);
  await expect(page.getByTestId("arrived")).toContainText("지금 목록에 없어요");
  await expect(page.getByTestId("product-facts")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await page.getByTestId("ramen-list").getByRole("button").first().click();
  await expect(page.getByTestId("arrived")).toHaveCount(0);
  await expect(page.getByTestId("product-facts")).toBeVisible();
});

test("자료 기준: 측정 주와 받은 시각을 보여 주고, 실패가 확인됐을 때만 실패라고 한다", async ({ page }) => {
  // 새 주 자료가 나올 때가 아직 안 됐으면 아무 안내가 없다
  await page.clock.setFixedTime(new Date(`${data.weekStart}T12:00:00+09:00`));
  for (const path of ["/", SAMPLES[0]]) {
    await page.goto(path);
    const box = page.getByTestId("data-status");
    await expect(box).toHaveAttribute("data-collected-at", data.collectedAt);
    await box.locator("summary").click();
    await expect(box).toContainText(`GenRank 측정 주${data.weekStart} 주`);
    await expect(box).toContainText("전체 데이터 검증을 통과한 때");
    await expect(page.getByTestId("data-failure")).toHaveCount(status.failure ? 1 : 0);
    await expect(page.getByTestId("data-overdue")).toHaveCount(0);
  }
  // 새 주가 막 시작됐으면 오류가 아니라 기다리는 중이라고 한다
  await page.clock.setFixedTime(new Date(Date.parse(`${data.weekStart}T12:00:00+09:00`) + 8 * 86_400_000));
  await page.goto("/");
  await expect(page.getByTestId("data-waiting")).toHaveCount(status.failure ? 0 : 1);
  await expect(page.getByTestId("data-overdue")).toHaveCount(0);
  // 때가 지났는데 자료가 그대로면 실패로 단정하지 않고 확인되지 않았다고만 한다
  await page.clock.setFixedTime(new Date(Date.parse(`${data.weekStart}T12:00:00+09:00`) + 11 * 86_400_000));
  await page.goto("/");
  await expect(page.getByTestId("data-overdue")).toHaveCount(status.failure ? 0 : 1);
  await expect(page.getByTestId("data-failure")).toHaveCount(status.failure ? 1 : 0);
});

test("이번 주에 추천되지 않은 컵라면은 지난 추천이라고 적는다", async ({ page }) => {
  test.skip(data.resting.length === 0, "이번 주에는 해당하는 컵라면이 없음");
  await page.goto(pagePath.cup(data.products[data.resting[0]]));
  await expect(page.getByTestId("past-cup")).toContainText(`${data.weekStart} 주 GenRank 측정에서는 이 이름이 추천되지 않았어요`);
  await expect(page.getByTestId("start-with-cup")).toHaveAttribute("href", startWithCup(data.products[data.resting[0]]));
});

test("컵라면 소식: 견준 두 주가 있을 때만 달라진 점을 적는다", async ({ page }) => {
  await page.goto("/");
  const box = page.getByTestId("week-news");
  const fresh = freshOffers(data, null, "simple").length > 0;
  await expect(box).toContainText(data.news && hasNews(data.news) ? "컵라면" : fresh ? "이번 주 새 한 끼" : data.news ? "컵라면" : `${data.weekStart} 주 AI 추천이에요. 다음 주 추천이 나오면`);
  await expect(box.locator("summary")).toHaveCount((data.news && hasNews(data.news)) || fresh ? 1 : 0);
  if (!data.news) await expect(box).not.toContainText(/새로 추천|달라졌어요/);
});
