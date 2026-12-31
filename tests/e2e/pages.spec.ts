import { expect, test, type APIRequestContext } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const enc = encodeURIComponent;
const SAMPLES = [`/ramen/${enc("신라면-큰사발")}`, `/ramen/${enc("신라면-건면-사발")}`, "/ramen", `/brands/${enc("오뚜기")}`, `/brands/${enc("농심-신라면")}`, "/questions/food-instant-best-diet-meal", "/categories/products-food-instant"];

async function sitemapPaths(request: APIRequestContext) {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
}
const pick = (html: string, re: RegExp) => html.match(re)?.[1] ?? "";

test("sitemap의 모든 페이지: 200, 고유한 제목·설명, 대표 주소, 공유 이미지, 첫 HTML에 내용", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "화면 크기와 상관없는 검사");
  test.setTimeout(90_000);
  const urls = await sitemapPaths(request);
  expect(urls.length).toBeGreaterThanOrEqual(50);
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
      expect(html).toContain("2026-12-27 주");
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
  for (const t of ["신라면 큰사발", "1,550mg", "501kcal", "P108-003000400-0866", "2026-10-27 수정", "AI 답변 6개 중", "가장 맛있는 라면과 간편식은?", `https://www.genrank.com/ko-kr/e/${enc("농심-신라면")}`]) expect(html).toContain(t);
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

test("상세 페이지에서 컵을 고른 채 첫 화면으로 가고, 주소·요청·저장소에 남지 않는다", async ({ page }) => {
  const sent: string[] = [];
  // 상세 페이지를 여는 요청이 끝난 뒤, 넘어가기를 누른 다음에 보내는 것만 본다
  await page.goto(`/ramen/${enc("신라면컵")}`, { waitUntil: "networkidle" });
  page.on("request", (r) => sent.push(decodeURIComponent(`${r.url()} ${r.headers().referer ?? ""} ${r.postData() ?? ""}`)));
  const start = page.getByTestId("start-with-cup");
  await start.focus();
  await page.keyboard.press("Enter");
  const chosen = page.getByTestId("ramen-list").getByRole("button", { pressed: true });
  await expect(chosen).toContainText("신라면컵");
  await expect(page.getByTestId("arrived")).toContainText("「신라면컵」을 골라 두었어요");
  await expect(page).toHaveURL(/\/$/);
  const step = page.getByTestId("profile-step");
  await step.getByRole("button", { name: "19~29세" }).click();
  await step.getByRole("button", { name: "여성" }).click();
  await expect(page.getByTestId("eaten-summary")).toContainText("1,290mg");
  await expect(page).toHaveURL(/\/$/);
  expect(sent.filter((s) => /cup=|신라면컵|19-29|female/.test(s))).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length)).toBe(0);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  // 다른 컵라면 고르기와 새로고침은 전과 같이 모두 비운다
  await page.getByTestId("try-another").getByRole("button").click();
  await expect(chosen).toHaveCount(0);
  await expect(page.getByTestId("arrived")).toHaveCount(0);
  await page.goto(`/#cup=${enc("신라면-큰사발")}`);
  await page.reload();
  await expect(page.getByText("0/3")).toBeVisible();
});

test("목록에 없는 컵으로 오면 알려 주고, 직접 고를 수 있다", async ({ page }) => {
  await page.goto(`/#cup=${enc("없는컵")}`);
  await expect(page.getByTestId("arrived")).toContainText("지금 목록에 없어요");
  await expect(page.getByText("0/3")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.getByTestId("ramen-list").getByRole("button").first().click();
  await expect(page.getByTestId("arrived")).toHaveCount(0);
  await expect(page.getByText("1/3")).toBeVisible();
});
