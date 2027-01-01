import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { HOME_URL } from "@/lib/plan/meal-card";

type Shared = { files: { name: string; type: string; size: number }[]; keys: string[] };
declare global {
  interface Window {
    shared: Shared[];
    copied: string[];
  }
}

/** 공유·복사 기능을 흉내 낸다. share: 결과(ok) 또는 오류 이름, null이면 지원하지 않는 기기 */
async function device(page: Page, { share = null, copy = true }: { share?: string | null; copy?: boolean } = {}) {
  await page.addInitScript(
    ({ share, copy }) => {
      window.shared = [];
      window.copied = [];
      const set = (k: string, value: unknown) => Object.defineProperty(navigator, k, { value, configurable: true });
      set("canShare", share === null ? undefined : () => true);
      set("share", share === null ? undefined : async (d: ShareData) => {
        window.shared.push({ files: d.files!.map((f) => ({ name: f.name, type: f.type, size: f.size })), keys: Object.keys(d) });
        if (share !== "ok") throw new DOMException("", share);
      });
      set("clipboard", { writeText: async (t: string) => {
        if (!copy) throw new DOMException("", "NotAllowedError");
        window.copied.push(t);
      } });
    },
    { share, copy },
  );
}

async function start(page: Page, style: RegExp, cup = 0) {
  await page.goto("/");
  const step = page.getByTestId("profile-step");
  await page.getByTestId("ramen-list").getByRole("button").nth(cup).click();
  await step.getByRole("button", { name: "19~29세" }).click();
  await step.getByRole("button", { name: "여성" }).click();
  await page.getByRole("button", { name: style }).first().click();
  await expect(page.getByTestId("meal-kit")).toBeVisible();
}
const open = (page: Page) => page.getByRole("button", { name: /장보기 목록 열기/ }).click();
const list = (page: Page) => page.getByTestId("shopping-list");
const nameOf = (page: Page, slot: string) => page.getByTestId(`slot-${slot}`).locator("p.font-black").innerText();
const COOK = /조금 요리할래/;
const SIMPLE = /간단히 차려/;
const BUY = /사서 먹을래/;

test("식사 방식별 목록: 요리는 재료와 순서, 간단히·사서는 고른 제품과 근거", async ({ page }) => {
  await device(page);
  await start(page, COOK);
  await open(page);
  await expect(list(page).getByRole("heading", { name: `「${await nameOf(page, "main")}」 재료` })).toBeVisible();
  await expect(list(page)).toContainText(await nameOf(page, "base"));
  await expect(page.getByTestId("cook-steps").first()).toContainText("만드는 순서");

  await page.getByRole("button", { name: SIMPLE }).first().click();
  // 열어 둔 목록은 그대로 열려 있고 내용만 바뀐다
  await expect(list(page)).not.toContainText("레시피 DB");
  await expect(page.getByTestId("cook-steps")).toHaveCount(0);
  await expect(page.getByTestId("heat-note")).toContainText("확인된 자료가 없어요");

  await page.getByRole("button", { name: BUY }).first().click();
  await expect(page.getByTestId("heat-note")).toHaveCount(0);
  await expect(list(page).getByRole("checkbox")).toHaveCount(2);
  for (const slot of ["main", "side"]) await expect(list(page)).toContainText(await nameOf(page, slot));
  await expect(list(page)).toContainText(/AI 답변 \d+개 중 \d+개/);
  await expect(list(page).getByRole("link").first()).toHaveAttribute("href", /genrank\.com\/ko-kr\/q\//);
  await expect(list(page)).toContainText("파는 곳, 가격, 재고는 확인된 자료가 없어");
});

test("메뉴·다시 뽑기·방식·컵이 바뀌면 목록도 바뀌고, 남는 것의 체크는 이어진다", async ({ page }) => {
  await device(page);
  await start(page, BUY);
  await open(page);
  const [main, side] = [await nameOf(page, "main"), await nameOf(page, "side")];
  await list(page).getByRole("checkbox", { name: side }).check();
  await expect(page.getByTestId("shopping-progress")).toContainText("2개 중 1개");

  await page.getByTestId("slot-main").getByRole("button", { name: /다른 것/ }).click();
  await expect(list(page)).not.toContainText(main);
  await expect(list(page)).toContainText(await nameOf(page, "main"));
  await expect(list(page).getByRole("checkbox", { name: side })).toBeChecked();

  const before = await nameOf(page, "main");
  await page.getByRole("button", { name: "다시 뽑기", exact: true }).click();
  await expect(list(page)).not.toContainText(before);
  await expect(list(page)).toContainText(await nameOf(page, "main"));

  await page.getByTestId("ramen-list").getByRole("button").nth(3).click();
  await expect(list(page)).toContainText(await nameOf(page, "main"));
  await expect(list(page)).toContainText(await nameOf(page, "side"));
  await expect(list(page).getByRole("checkbox")).toHaveCount(2);

  // 다른 컵라면을 고르면 체크도 비운다. 기기에는 고른 컵라면 이름만 남고 나이대·성별과 장보기 체크는 남지 않는다
  await page.getByRole("button", { name: /다른 컵라면 고르기/ }).click();
  await expect(page.getByTestId("meal-kit")).toHaveCount(0);
  const left = await page.evaluate(() => [Object.keys(localStorage), sessionStorage.length, location.search + location.hash, JSON.parse(localStorage["cup-ramyeon-day"])]);
  expect(left.slice(0, 3)).toEqual([["cup-ramyeon-day"], 0, ""]);
  expect(left[3]).toEqual({ v: 1, recent: expect.any(Array), reference: null, trays: [] });
});

test("흔들어 다시 뽑으면 목록이 바뀌고, 체크한 뒤에는 흔들려도 그대로다", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await device(page);
  await start(page, COOK);
  await open(page);
  const shake = () =>
    page.evaluate(() => {
      for (const x of [20, -20, 20, -20]) window.dispatchEvent(new DeviceMotionEvent("devicemotion", { acceleration: { x, y: 0, z: 0 } }));
    });
  const first = await nameOf(page, "main");
  await list(page).scrollIntoViewIfNeeded();
  await shake();
  await expect(list(page)).not.toContainText(first);
  await list(page).getByRole("checkbox").first().check();
  await expect(page.getByTestId("shopping-progress")).toContainText("흔들어도 메뉴가 바뀌지 않아요");
  const kept = await list(page).textContent();
  await page.waitForTimeout(1300); // 연달아 흔든 것으로 세지 않는 시간
  await shake();
  await expect(page.getByTestId("meal-tray")).toContainText("흔들어도 바뀌지 않아요");
  expect(await list(page).textContent()).toBe(kept);
});

test("목록 복사: 성공하면 알리고, 체크가 바뀌면 안내를 지운다. 개인정보는 없다", async ({ page }) => {
  await device(page);
  await start(page, COOK);
  await open(page);
  await list(page).getByRole("checkbox").first().check();
  await list(page).getByRole("button", { name: "목록 전체 복사" }).click();
  await expect(list(page)).toContainText("장보기 목록을 복사했어요");
  const [text] = await page.evaluate(() => window.copied);
  expect(text).toContain("☑");
  expect(text.match(/[☑☐]/g)).toHaveLength(await list(page).getByRole("checkbox").count());
  expect(text).not.toMatch(/여성|19~29|신라면/);
  await list(page).getByRole("checkbox").first().uncheck();
  await expect(list(page)).not.toContainText("복사했어요");
});

test("복사가 막히면 성공이라고 하지 않고 글을 보여 준다", async ({ page }) => {
  await device(page, { copy: false });
  await start(page, BUY);
  await open(page);
  await list(page).getByRole("button", { name: "목록 전체 복사" }).click();
  const box = list(page).getByRole("textbox", { name: /직접 골라 복사/ });
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(/장보기 목록/);
  await expect(list(page)).not.toContainText("복사했어요");
});

test("식판 이미지 저장: 지금 식판으로 PNG를 내려받고, 메뉴가 바뀌면 지난 그림을 치운다", async ({ page }) => {
  await device(page);
  const sent: string[] = [];
  await start(page, BUY);
  page.on("request", (r) => void (/^https?:/.test(r.url()) && sent.push(r.url())));
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "식판 이미지 저장" }).click()]);
  expect(file.suggestedFilename()).toBe("컵라면먹은날-한끼식판.png");
  const png = readFileSync(await file.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1560]);
  expect(png.length).toBeGreaterThan(50_000);
  expect(sent).toEqual([]);
  await expect(page.getByTestId("card-message")).toContainText("내려받기를 시작했어요");
  const preview = page.getByTestId("card-preview");
  await expect(preview).toHaveAttribute("alt", new RegExp((await nameOf(page, "main")).replace(/[()&!+]/g, ".")));
  await expect(preview).not.toHaveAttribute("alt", /여성|19~29/);

  // 그림 속 QR 코드를 실제로 읽으면 공개 첫 화면 주소만 나온다
  const size = 260;
  const pixels = await preview.evaluate(async (img: HTMLImageElement, size) => {
    await img.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
    const paint = canvas.getContext("2d")!;
    paint.drawImage(img, 1080 - size, 1560 - size, size, size, 0, 0, size, size);
    return [...paint.getImageData(0, 0, size, size).data];
  }, size);
  expect(jsQR(new Uint8ClampedArray(pixels), size, size)?.data).toBe(HOME_URL);

  await page.getByTestId("slot-main").getByRole("button", { name: /다른 것/ }).click();
  await expect(preview).toHaveCount(0);
  await expect(page.getByTestId("card-message")).toBeEmpty();
});

test("가상 비교에서 컵을 바꿔도 그림은 실제로 고른 컵이고, 기준을 넘으면 비교용이라고 적는다", async ({ page }) => {
  await device(page);
  await start(page, BUY);
  await page.getByTestId("cup-compare").getByLabel("견줄 컵라면").selectOption({ label: "신라면 건면 사발 (작은컵)" });
  // 이 컵에 「사서」는 기준 이내 메인이 하나뿐이라, 다른 것으로 바꾸면 기준을 넘는다
  await page.getByTestId("slot-main").getByRole("button", { name: /다른 것/ }).click();
  await expect(page.getByTestId("meal-state")).toHaveAttribute("data-fit", "compare");
  await page.getByRole("button", { name: "메뉴 글로 복사" }).click();
  await expect(page.getByTestId("meal-kit")).toContainText("메뉴를 글로 복사했어요");
  const [text] = await page.evaluate(() => window.copied);
  expect(text).toContain("컵라면: 신라면 큰사발");
  expect(text).not.toContain("건면");
  expect(text).toContain("비교용 한 끼");
  expect(text).toContain("2026-12-27 주");
  await page.getByRole("button", { name: "식판 이미지 저장" }).click();
  await expect(page.getByTestId("card-preview")).toHaveAttribute("alt", /비교용 한 끼\. 신라면 큰사발/);
});

for (const [result, message] of [
  ["ok", "고른 앱으로 식판 그림을 넘겼어요"],
  ["AbortError", "공유를 취소했어요"],
  ["NotAllowedError", "한 번 더 눌러 주세요"],
  ["DataError", "공유하지 못했어요"],
] as const)
  test(`공유(${result}): ${message}`, async ({ page }) => {
    await device(page, { share: result });
    await start(page, SIMPLE);
    expect(await page.evaluate(() => window.shared.length)).toBe(0);
    await page.getByRole("button", { name: "공유하기" }).click();
    await expect(page.getByTestId("card-message")).toContainText(message);
    if (result !== "ok") await expect(page.getByTestId("card-message")).not.toContainText("넘겼어요");
    // 그림 파일과 서비스 이름만 넘긴다. 주소는 넣지 않는다
    const [shared] = await page.evaluate(() => window.shared);
    expect(shared.keys).toEqual(["files", "title"]);
    expect(shared.files).toMatchObject([{ name: "컵라면먹은날-한끼식판.png", type: "image/png" }]);
    await expect(page.getByRole("button", { name: "메뉴 글로 복사" })).toHaveCount(result === "DataError" ? 1 : 0);
  });

test("그림을 만들지 못하면 알리고 글로 복사하게 한다", async ({ page }) => {
  await device(page, { share: "ok" });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null);
  });
  await start(page, SIMPLE);
  for (const name of ["식판 이미지 저장", "공유하기"]) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByTestId("card-message")).toContainText("그림을 만들지 못했어요");
  }
  await expect(page.getByTestId("card-preview")).toHaveCount(0);
  await page.getByRole("button", { name: "메뉴 글로 복사" }).click();
  expect(await page.evaluate(() => window.copied)).toHaveLength(1);
});

test("키보드와 접근성: 열기·체크·저장을 키보드로 하고 자동 검사를 통과한다", async ({ page }) => {
  await device(page);
  await start(page, COOK);
  const toggle = page.getByRole("button", { name: /장보기 목록/ });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  // 제품 줄에는 근거 링크가 있어 첫 번째가 체크 칸이다
  await expect(list(page).getByRole("checkbox").first()).toBeFocused();
  await page.keyboard.press("Space");
  await expect(list(page).getByRole("checkbox").first()).toBeChecked();
  const save = page.getByRole("button", { name: "식판 이미지 저장" });
  await save.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("card-preview")).toBeVisible();
  await expect(save).toBeFocused();
  await page.waitForTimeout(300);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // 누르는 칸의 높이
  for (const b of await page.getByTestId("meal-kit").getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

// 시험용 데이터(tests/fixtures)에는 가상의 이전 주(2026-12-20)와 견준 결과가 들어 있다
test("컵라면 소식: 접힌 한 줄로 시작하고, 이유별로 나눠 적고, 상세 페이지로 간다", async ({ page }) => {
  await page.goto("/");
  const news = page.getByTestId("week-news");
  await expect(news).toContainText("새로 추천된 컵라면: 진짬뽕컵");
  const details = page.getByTestId("week-news-details");
  await expect(details).toBeHidden();
  // 접혀 있을 때는 첫 화면을 밀어내지 않는다
  expect((await news.boundingBox())!.height).toBeLessThanOrEqual(90);
  await news.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(details).toBeVisible();
  const part = (name: string) => details.locator("section").filter({ has: page.getByRole("heading", { name }) });
  await expect(part("이번에는 추천에 나오지 않았어요")).toContainText("판매나 품질과는 상관없어요");
  await expect(part("이 서비스가 목록을 고쳤어요")).toContainText("너구리 큰사발");
  await expect(part("새로 추천된 컵라면")).not.toContainText("너구리");
  await expect(part("식약처 영양값이 바뀌었어요")).toContainText("신라면컵: 나트륨");
  await expect(part("추천한 AI 답변 수가 달라졌어요")).toContainText(/답변 6개 중 \d개 → \d개/);
  await expect(details).toContainText("2026-12-20 주와 2026-12-27 주 측정을 견줬어요");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await part("새로 추천된 컵라면").getByRole("link", { name: "진짬뽕컵", exact: true }).click();
  await expect(page).toHaveURL(/\/ramen\//);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("진짬뽕컵");
});

test("소식의 컵을 누르면 그 컵이 골라지고, 바뀐 발견은 가상 비교로 이어진다", async ({ page }) => {
  await page.goto("/");
  const pressed = page.getByTestId("ramen-list").getByRole("button", { pressed: true });
  await page.getByTestId("week-news").locator("summary").click();
  await page.getByRole("link", { name: /이 컵 먹었어요 ?: 진짬뽕컵/ }).click();
  await expect(pressed).toContainText("진짬뽕컵");
  await expect(page.getByTestId("arrived")).toBeInViewport();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "신라면 큰사발 골라 두고 비교하기" }).click();
  await expect(pressed).toContainText("신라면 큰사발");
  const step = page.getByTestId("profile-step");
  await step.getByRole("button", { name: "19~29세" }).click();
  await step.getByRole("button", { name: "여성" }).click();
  await expect(page.getByTestId("cup-compare").getByLabel("견줄 컵라면")).toHaveValue("cup:P108-003000400-0975");
  await expect(page.getByTestId("compare-summary")).toContainText("신라면 큰사발 뒤 5개, 신라면컵 뒤 29개");
  expect(await page.evaluate(() => sessionStorage.length + document.cookie.length)).toBe(0);
});

test("서비스 주소 복사: 첫 화면 주소만 담고, 막히면 직접 복사하게 한다", async ({ page }) => {
  await device(page);
  await start(page, BUY);
  await page.getByRole("button", { name: "이 서비스 주소 복사" }).click();
  await expect(page.getByText("주소를 복사했어요")).toBeVisible();
  expect(await page.evaluate(() => window.copied)).toEqual([`${new URL(page.url()).origin}/`]);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
  await page.reload();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
  await page.getByRole("button", { name: "이 서비스 주소 복사" }).click();
  await expect(page.getByRole("textbox", { name: /직접 골라 복사/ })).toHaveValue(/^https?:\/\/[^/]+\/$/);
  await expect(page.getByText("주소를 복사했어요")).toHaveCount(0);
});

test("소식에서 이미 고른 컵을 다시 눌러도 식판과 체크한 장보기 목록이 그대로다", async ({ page }) => {
  await start(page, BUY);
  await page.getByTestId("ramen-list").getByRole("button", { name: /신라면 큰사발/ }).click();
  await open(page);
  await list(page).getByRole("checkbox").first().check();
  await expect(page.getByTestId("shopping-progress")).toContainText("1개 준비했어요");
  const before = await list(page).textContent();
  await page.getByTestId("week-news").locator("summary").click();
  await page.getByRole("link", { name: "신라면 큰사발 골라 두고 비교하기" }).click();
  await expect(page.getByTestId("arrived")).toBeInViewport();
  await expect(list(page).getByRole("checkbox").first()).toBeChecked();
  expect(await list(page).textContent()).toBe(before);
});
