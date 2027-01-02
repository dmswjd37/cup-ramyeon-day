/**
 * GenRank 수치 옆의 원문 링크: 적힌 수, 질문, 이름이 데이터와 같고 링크가 바로 그 질문·이름으로 가는지.
 * 고정 데이터(3218)에는 지난주와 달라진 수가 있고, 실제 데이터(3219)에서는 모든 공개 페이지를 본다.
 */
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from "@/lib/genrank/links";
import { allPaths } from "@/lib/pages/catalog";
import { displayName } from "@/lib/plan/recommend";
import type { AppData } from "@/lib/plan/types";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as AppData;
const isLive = (project: string) => project.startsWith("live");
const dataOf = (project: string) => read(isLive(project) ? "src/data/app-data.json" : "tests/fixtures/app-data.json");

/** 이 화면의 모든 수치 자리와 GenRank 링크를 본다. 본 수치 자리 수를 돌려준다 */
async function check(page: Page, data: AppData, where: string) {
  const seen = await page.evaluate(() => ({
    spots: [...document.querySelectorAll("[data-mention]")].map((e) => ({ key: e.getAttribute("data-mention")!, text: e.textContent!, tag: e.closest("li")?.querySelector("[data-testid=price-tag]")?.textContent ?? "", links: [...e.querySelectorAll("a")].map((a) => a.href),
      // 진열대의 질문 원문은 같은 진열대의 공통 출처에 있다. 가격표에 적힌 질문 이름과 같은 글이어야 짝을 알 수 있다
      shelf: e.matches("[data-testid=tag-source]"),
      label: e.closest("li")?.querySelector("[data-testid=price-tag] > span")?.textContent ?? "" })),
    shelfLinks: [...document.querySelectorAll<HTMLAnchorElement>(".shelf-frame > .shelf-group a")].map((a) => ({ href: a.href, label: a.firstChild!.textContent! })),
    links: [...document.querySelectorAll<HTMLAnchorElement>('a[href*="genrank.com"]')].map((a) => ({ href: a.href, nested: Boolean(a.parentElement!.closest("button, a, label, summary, [role=button]")), target: a.target, rel: a.rel, name: a.textContent! })),
    groups: [...document.querySelectorAll<HTMLElement>("[data-testid=source-group]")].map((e) => ({ questions: e.dataset.questions!.split("|"), text: e.textContent!, categories: [...e.querySelectorAll<HTMLAnchorElement>('a[href*="/c/"]')].map((a) => a.href) })),
    nutrition: [...document.querySelectorAll("[data-testid=nutrition-source]")].map((e) => ({ text: e.textContent!, links: e.querySelectorAll("a").length })),
  }));
  const mentions = [...Object.values(data.products), ...data.brands].flatMap((p) => p.mentions);
  const known = new Set([
    ...Object.keys(data.questions).map(genrankQuestionUrl),
    ...Object.values(data.questions).flatMap((q) => q.categories.map(genrankCategoryUrl)),
    ...[...Object.values(data.products).flatMap((p) => p.genrank), ...data.brands].map((g) => genrankEntityUrl(g.slug)),
  ]);
  for (const s of seen.spots) {
    const [question, entity, answers] = s.key.split("|");
    expect(mentions.some((m) => m.slug === question && m.entity.slug === entity && m.answers === Number(answers)), `${where} 데이터에 없는 수: ${s.key}`).toBe(true);
    if (s.shelf) {
      expect(s.links, `${where} ${s.key}`).toEqual([genrankEntityUrl(entity)]);
      expect(seen.shelfLinks.filter((l) => l.href === genrankQuestionUrl(question)), `${where} ${s.key}`).toEqual([{ href: genrankQuestionUrl(question), label: s.label }]);
    } else expect(s.links, `${where} ${s.key}`).toContain(genrankQuestionUrl(question));
    expect(s.links, `${where} ${s.key}`).toContain(genrankEntityUrl(entity));
    // 화면에 적힌 수(진열대는 바로 위 가격표)가 그 질문의 답변 수와 추천 수다
    expect((s.text + s.tag).replace(/\s+/g, " "), `${where} ${s.key}`).toMatch(new RegExp(`${data.questions[question].answers}개 중 ${answers}개`));
  }
  for (const l of seen.links) {
    expect(known.has(l.href), `${where} 모르는 주소: ${l.href}`).toBe(true);
    expect(l.nested, `${where} 버튼이나 다른 링크 안에 든 링크: ${l.name}`).toBe(false);
    expect([l.target, l.rel], l.name).toEqual(["_blank", "noopener noreferrer"]);
    expect(l.name).toContain("GenRank.com, 새 창");
  }
  // 묶음의 공통 출처: 그 질문들이 실제로 속한 카테고리만, 한 번씩
  for (const g of seen.groups) {
    expect(g.text, where).toContain("출처: GenRank.com");
    expect(g.text, where).toContain(`${data.weekStart} 주 측정`);
    expect(g.categories, `${where} ${g.questions}`).toEqual([...new Set(g.questions.flatMap((s) => data.questions[s].categories))].map(genrankCategoryUrl));
  }
  for (const n of seen.nutrition) {
    expect(n.text, where).toContain("영양정보 출처: 식약처");
    expect(n.links, `${where} 식약처 출처에 링크`).toBe(0);
  }
  return seen.spots.length;
}

const lids = (page: Page) => page.getByTestId("ramen-list").getByRole("button");
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.getByTestId("ready-notice")).toHaveCount(0);
};

test("모든 공개 페이지의 추천 수 옆 링크가 그 질문과 그 이름으로 간다", async ({ page }, info) => {
  test.skip(info.project.name !== "live-desktop", "실제 데이터에서 한 번만 본다");
  const data = dataOf(info.project.name);
  let spots = 0;
  for (const path of allPaths(data)) {
    await page.goto(path);
    spots += await check(page, data, path);
  }
  expect(spots).toBeGreaterThan(200);
});

test("컵라면을 모두 눌러도 근거의 수와 링크가 맞는다", async ({ page }, info) => {
  test.slow();
  const data = dataOf(info.project.name);
  await open(page);
  if (await page.getByTestId("shelf-whole").isVisible()) await page.getByTestId("shelf-whole").click();
  for (const id of data.ramen) {
    const name = displayName(data.products[id].name);
    const shelf = page.getByTestId("shelf-toggle");
    if ((await shelf.isVisible()) && (await shelf.getAttribute("aria-expanded")) === "false") await shelf.click();
    await lids(page).filter({ has: page.locator(".shelf-name").getByText(name, { exact: true }) }).click();
    await expect(page.getByTestId("product-title")).toHaveText(name);
    const sources = page.getByTestId("ramen-sources");
    await expect(sources.locator("[data-mention]")).toHaveCount(data.products[id].mentions.length);
    expect(await check(page, data, name)).toBeGreaterThan(0);
    // 식판 바로 아래: GenRank.com과 식약처를 따로 적고, AI가 추천한 메뉴마다 수가 있다
    const near = page.getByTestId("tray-source");
    await expect(near.getByTestId("source-group")).toHaveCount(1);
    await expect(near.getByTestId("nutrition-source")).toHaveCount(1);
    await expect(near.locator("[data-mention]").first()).toContainText(/AI 답변 \d+개 중 \d+개\s*질문.*(제품|제품군) 「/);
  }
});

test("PC 진열대: 질문마다 가격표 아래 링크가 그 수의 원문으로 가고, 눌러도 컵이 골라지지 않는다", async ({ page, context }, info) => {
  test.skip(info.project.name.includes("mobile"), "진열대는 큰 화면에만 있다");
  const data = dataOf(info.project.name);
  await page.setViewportSize({ width: 1280, height: 720 });
  await context.route(/genrank\.com/, (r) => r.fulfill({ contentType: "text/html", body: "<title>원문</title>" }));
  await open(page);
  await page.getByTestId("shelf-whole").click();
  const questions = page.getByTestId("question-filter").getByRole("button");
  for (let i = 0; i < (await questions.count()); i++) {
    await questions.nth(i).click();
    await expect(page.getByTestId("tag-source")).toHaveCount(await page.getByTestId("price-tag").count());
    await check(page, data, `질문 ${i}`);
    // 질문 원문은 가격표에 나온 질문마다 한 번, 카테고리와 측정 주는 진열대에 한 번
    const used = new Set(await page.getByTestId("price-tag").evaluateAll((all) => all.map((e) => e.getAttribute("data-question")!)));
    if (i > 0) expect(used.size).toBe(1);
    const picker = page.getByTestId("cup-picker");
    await expect(picker.locator('a[href*="/ko-kr/q/"]:visible')).toHaveCount(used.size);
    await expect(picker.locator('a[href*="/ko-kr/c/"]:visible')).toHaveCount(1);
    await expect(picker.getByText(`${data.weekStart} 주 측정`).filter({ visible: true })).toHaveCount(1);
  }
  // 질문마다 수를 낸 이름이 다르다: 첫 번째 이름으로 잇지 않는다
  const spicy = "food-instant-best-spicy-ramen";
  await page.getByTestId("question-filter").getByRole("button", { name: /인기 매운/ }).click();
  const jin = data.ramen.map((id) => data.products[id]).find((p) => p.name === "진라면컵 매운맛");
  const mention = jin?.mentions.find((m) => m.slug === spicy);
  const slot = page.locator(".shelf-slot").filter({ hasText: jin?.name ?? "컵" }).first();
  if (mention) await expect(slot.getByTestId("tag-source")).toHaveAttribute("data-mention", `${spicy}|${mention.entity.slug}|${mention.answers}`);
  for (const link of [...(await slot.getByTestId("tag-source").getByRole("link").all()), ...(await page.locator(".shelf-group").getByRole("link").all())]) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(23.5);
    const [popup] = await Promise.all([context.waitForEvent("page"), link.click()]);
    await popup.close();
  }
  await expect(lids(page).and(page.locator('[aria-pressed="true"]'))).toHaveCount(0);
  await expect(page.getByTestId("question-filter").getByRole("button", { name: /인기 매운/ })).toHaveAttribute("aria-pressed", "true");
  await slot.getByRole("button").click();
  await expect(page.getByTestId("product-title")).toBeVisible();
  await expect(page.getByTestId("tag-source").first()).toBeHidden();
});

test("PC 진열대의 공통 출처가 선반 이름과 겹치지 않는다", async ({ page }, info) => {
  test.skip(info.project.name.includes("mobile"), "진열대는 큰 화면에만 있다");
  await open(page);
  for (const width of [1024, 1152, 1279, 1280, 1440, 1920])
    for (const name of [/모든 질문/, /인기 매운/]) {
      await page.setViewportSize({ width, height: 900 });
      await page.getByTestId("question-filter").getByRole("button", { name }).click();
      const overlap = await page.evaluate(() => {
        const a = document.querySelector(".shelf-group")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(".shelf-title")!);
        return [...range.getClientRects()].some((b) => a.left < b.right + 8 && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
      });
      expect(overlap, `${width} ${name}`).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`).toBe(true);
    }
  expect((await new AxeBuilder({ page }).include(".shelf-frame").analyze()).violations.map((v) => v.id)).toEqual([]);
});

test("지난주와 달라진 수에도 그 질문과 그 이름의 원문이 붙는다", async ({ page }, info) => {
  test.skip(isLive(info.project.name), "견줄 지난주가 있는 고정 데이터로 본다");
  const data = dataOf(info.project.name);
  await open(page);
  await page.getByTestId("week-news").locator("summary").first().click();
  const changes = page.getByTestId("answer-change");
  await expect(changes).toHaveCount(Math.min(3, data.news!.answers.length));
  for (const [i, a] of data.news!.answers.slice(0, 3).entries()) {
    const li = changes.nth(i);
    await expect(li).toContainText(`${a.total}개 중 ${a.before}개 → ${a.after}개`);
    const entity = Object.values(data.products).flatMap((p) => p.genrank).find((g) => displayName(g.name) === a.name)!;
    await expect(li.locator(`a[href="${genrankQuestionUrl(a.question)}"]`)).toHaveCount(1);
    await expect(li.locator(`a[href="${genrankEntityUrl(entity.slug)}"]`)).toHaveCount(1);
  }
  await check(page, data, "소식");
});

test("질문·카테고리·브랜드 페이지: 링크가 늘어도 접근성 위반과 가로 넘침이 없다", async ({ page }, info) => {
  const data = dataOf(info.project.name);
  for (const path of ["/questions/food-instant-best-spicy-ramen", "/categories/products-food-instant", `/brands/${encodeURIComponent(data.brands[0].slug)}`]) {
    for (const width of info.project.name.includes("mobile") ? [360, 390, 430] : [1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} ${width}`).toBe(true);
    }
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  }
});

test("식약처 영양값만 보여 주는 자리에는 GenRank 링크가 없다", async ({ page }, info) => {
  const data = dataOf(info.project.name);
  await page.goto(allPaths(data).find((p) => p.startsWith("/ramen/"))!);
  const nutrition = page.locator("section", { has: page.getByRole("heading", { level: 2, name: "영양성분" }) });
  await expect(nutrition.locator("table")).toBeVisible();
  await expect(nutrition.locator('a[href*="genrank.com"]')).toHaveCount(0);
  await page.goto("/ramen");
  await expect(page.getByTestId("cup-shelf").first().locator('a[href*="genrank.com"]')).toHaveCount(0);
});

test("식판의 출처가 휴대폰에서도 식판 가까이에 짧게 나온다", async ({ page }, info) => {
  const phone = info.project.name.includes("mobile");
  for (const width of phone ? [360, 390, 430] : [1280]) {
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    await lids(page).first().click();
    const [tray, source] = [await page.getByTestId("tray").boundingBox(), await page.getByTestId("tray-source").boundingBox()];
    // 식판 아래 한 줄 안내 다음에 바로 이어진다
    expect(source!.y - (tray!.y + tray!.height), `${width}`).toBeLessThan(90);
    // 공통 출처와 식약처에 네 줄, AI가 추천한 메뉴마다 두 줄까지
    const menus = await page.getByTestId("tray-source").locator("[data-mention]").count();
    expect(source!.height, `${width}, 메뉴 ${menus}개`).toBeLessThanOrEqual(110 + menus * 42);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect((await new AxeBuilder({ page }).include("[data-testid=tray-source]").analyze()).violations.map((v) => v.id)).toEqual([]);
});
