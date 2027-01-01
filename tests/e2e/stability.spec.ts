/**
 * 느린 응답·실패·빈 결과에서 화면에 무엇이 나오는지. 장애는 모두 이 파일 안에서 브라우저와 요청을 바꿔 만든다.
 * 서비스 코드에는 시험용 스위치가 없고, 외부 API도 부르지 않는다.
 * 화면 그림 남기기: STABILITY_SHOTS=1 (reports/screens/stability/)
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

declare global {
  interface Window {
    broken: boolean;
  }
}

const shot = async (page: Page, name: string) => {
  if (!process.env.STABILITY_SHOTS) return;
  const size = page.viewportSize()!.width < 600 ? "mobile" : "pc";
  await page.waitForTimeout(400); // 버튼 색이 바뀌는 중에 찍지 않는다
  await page.screenshot({ path: `reports/screens/stability/${name}-${size}.jpg`, type: "jpeg", quality: 80, scale: "css" });
};
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const center = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.scrollIntoView({ block: "center" }));

const step = (page: Page) => page.getByTestId("profile-step");
/** 데이터를 바꾼 화면은 한 번 다시 그려진다. 누르기 전에 준비가 끝났는지 본다 */
const ready = (page: Page) => expect(page.getByTestId("ready-notice")).toHaveCount(0);
async function pick(page: Page, cup = 0) {
  await ready(page);
  await page.getByTestId("ramen-list").getByRole("button").nth(cup).click();
  await step(page).getByRole("button", { name: "19~29세" }).click();
  await step(page).getByRole("button", { name: "여성" }).click();
}
const SIMPLE = /간단히 차려/;
async function meal(page: Page) {
  await page.goto("/");
  await pick(page);
  await page.getByTestId("meal-choices").getByRole("button", { name: SIMPLE }).click();
  await expect(page.getByTestId("tray")).toBeVisible();
}

/** 첫 화면에 실린 데이터를 바꾼다. 서버의 데이터는 그대로다 */
const withData = (page: Page, edit: (html: string) => string) =>
  page.route(
    (url) => url.pathname === "/" && !url.search,
    async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      const next = edit(html);
      expect(next, "바꿀 데이터를 찾지 못함").not.toBe(html);
      await route.fulfill({ response, body: next });
    },
  );

test.describe("느린 응답", () => {
  test("고르기 기능이 늦게 오면 준비 중이라고 알리고, 오면 사라진다", async ({ page }) => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    await page.route("**/_next/static/**/*.js*", async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const notice = page.getByTestId("ready-notice");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("준비하고 있어요");
    await expect(page.getByRole("link", { name: "다시 불러오기" })).toBeHidden();
    await shot(page, "01-preparing");
    release();
    await expect(notice).toHaveCount(0);
    await page.getByTestId("ramen-list").getByRole("button").first().click();
    await expect(page.getByTestId("product-facts")).toBeVisible();
  });

  test("고르기 기능을 끝내 받지 못하면 다시 불러올 수 있다", async ({ page }) => {
    await page.route("**/_next/static/**/*.js*", (route) => route.abort());
    await page.goto("/", { waitUntil: "commit" });
    const again = page.getByRole("link", { name: "다시 불러오기" });
    await expect(again).toBeVisible({ timeout: 15_000 });
    await shot(page, "02-not-prepared");
    await page.unroute("**/_next/static/**/*.js*");
    await again.click();
    await expect(page.getByTestId("ready-notice")).toHaveCount(0);
    await page.getByTestId("ramen-list").getByRole("button").first().click();
    await expect(page.getByTestId("product-facts")).toBeVisible();
  });

  test("평소에는 준비·연결 안내가 보이지 않는다", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("ready-notice")).toHaveCount(0);
    await page.waitForTimeout(1_000);
    await expect(page.getByTestId("page-status")).toBeEmpty();
    await expect(page.getByTestId("error-notice")).toHaveCount(0);
    await page.getByTestId("page-links").getByRole("link").first().click();
    await expect(page).toHaveURL(/\/ramen$/);
    await page.waitForTimeout(1_000);
    await expect(page.getByTestId("page-status")).toBeEmpty();
  });

  test("페이지 이동이 늦으면 여는 중 → 늦어지는 중으로 알리고, 열리면 사라진다", async ({ page }) => {
    const held: Route[] = [];
    let hold = true;
    await page.route((url) => url.searchParams.has("_rsc"), (route) => (hold ? void held.push(route) : route.continue()));
    await page.goto("/");
    const before = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.getByTestId("page-links").getByRole("link").first().click();
    await expect.poll(() => held.length).toBeGreaterThan(0);
    // 기다리는 동안 또 눌러도 같은 요청을 더 보내지 않는다
    const same = () => new Set(held.map((r) => r.request().url() + JSON.stringify(r.request().headers()["next-router-segment-prefetch"] ?? "")));
    await page.waitForTimeout(300);
    const sent = held.length;
    expect(same().size).toBe(sent);
    await page.getByTestId("page-links").getByRole("link").first().click();
    await page.waitForTimeout(300);
    expect(held.length).toBe(sent);
    const status = page.getByTestId("page-status");
    await expect(status).toContainText("페이지를 여는 중이에요");
    await shot(page, "03-moving");
    await expect(status).toContainText("늦게 열리고 있어요", { timeout: 12_000 });
    await shot(page, "04-moving-slow");
    // 떠 있는 안내라 아래 내용을 밀지 않는다
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(before);
    hold = false;
    await Promise.all(held.map((r) => r.continue()));
    await expect(page).toHaveURL(/\/ramen$/);
    await expect(status).toBeEmpty();
  });

  test("늦어질 때 다시 열기를 누르면 그 페이지를 새로 연다", async ({ page }) => {
    await page.route((url) => url.searchParams.has("_rsc"), () => {});
    await page.goto("/");
    await page.getByTestId("page-links").getByRole("link").first().click();
    await page.getByRole("button", { name: "다시 열기" }).click({ timeout: 12_000 });
    await expect(page).toHaveURL(/\/ramen$/);
    await expect(page.getByTestId("cup-shelf").first()).toBeVisible();
  });
});

test.describe("인터넷 끊김", () => {
  test("끊겨도 식판은 계속 쓰고, 누른 페이지는 다시 연결된 뒤 이어서 연다", async ({ page, context }) => {
    await meal(page);
    await context.setOffline(true);
    const status = page.getByTestId("page-status");
    await expect(status).toContainText("네트워크 연결이 끊겼어요");
    await shot(page, "05-offline");
    await axe(page);

    const main = await page.getByTestId("slot-main").textContent();
    await page.getByRole("button", { name: "다시 뽑기" }).click();
    await expect(page.getByTestId("slot-main")).not.toHaveText(main!);

    const now = await page.getByTestId("slot-main").textContent();
    await page.getByTestId("page-links").getByRole("link").first().click();
    await expect(status).toContainText("지금은 누른 페이지를 열 수 없어요");
    // 머리글 로고도 브라우저 오류 화면으로 보내지 않는다
    await page.getByRole("link", { name: "컵라면 먹은 날 첫 화면" }).click();
    await expect(page.getByTestId("slot-main")).toHaveText(now!);
    await page.getByTestId("page-links").getByRole("link").first().click();
    await shot(page, "06-offline-link");

    await context.setOffline(false);
    await expect(status).toContainText("다시 연결됐어요");
    await expect(page.getByTestId("slot-main")).toHaveText(now!);
    await status.getByRole("button", { name: "페이지 열기" }).click();
    await expect(page).toHaveURL(/\/ramen$/);
    await expect(status).toBeEmpty();
  });

  test("안내를 닫을 수 있고, 다시 연결되면 저절로 사라진다", async ({ page, context }) => {
    await page.goto("/");
    const status = page.getByTestId("page-status");
    await context.setOffline(true);
    await status.getByRole("button", { name: "닫기" }).click();
    await expect(status).toBeEmpty();
    await context.setOffline(false);
    await context.setOffline(true);
    await expect(status).toContainText("끊겼어요");
    await context.setOffline(false);
    await expect(status).toBeEmpty();
  });
});

test.describe("화면 오류", () => {
  /** 이 브라우저 기능을 부르면 오류가 나게 한다. window.broken을 끄면 원래대로 돌아온다 */
  const SECRET = "시험용 오류 secret-key-1234";

  test("고르기 화면이 깨져도 나머지는 남고, 다시 시도하면 돌아온다", async ({ page }) => {
    await page.addInitScript((message) => {
      window.broken = true;
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => {
        if (window.broken && q === "(pointer: coarse)") throw new Error(message);
        return real(q);
      };
    }, SECRET);
    await page.goto("/");
    const notice = page.getByTestId("error-notice");
    await expect(notice).toContainText("고르기 화면을 보여 드리지 못했어요");
    await expect(notice).toBeFocused();
    await expect(page.getByTestId("page-links")).toBeVisible();
    await expect(page.getByTestId("data-status")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("secret-key");
    await shot(page, "07-planner-error");
    await axe(page);
    await noOverflow(page);

    // 다시 시도했지만 또 실패
    await notice.getByRole("button", { name: "다시 시도" }).click();
    await expect(notice).toContainText("다시 해 봤지만 아직 안 돼요");
    await shot(page, "08-retry-failed");

    await page.evaluate(() => void (window.broken = false));
    await notice.getByRole("button", { name: "다시 시도" }).click();
    await expect(notice).toHaveCount(0);
    await pick(page);
    await expect(page.getByTestId("eaten-summary")).toBeVisible();
  });

  test("식판만 깨지면 고른 것과 차트는 그대로 두고 식판만 다시 그린다", async ({ page }) => {
    await page.addInitScript((message) => {
      const real = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (window.broken) throw new Error(message);
        return real.apply(this, args);
      };
    }, SECRET);
    await meal(page);
    await page.evaluate(() => void (window.broken = true));
    await page.getByRole("button", { name: "다시 뽑기" }).click();
    const notice = page.getByTestId("error-notice");
    await expect(notice).toContainText("식판을 보여 드리지 못했어요");
    await expect(page.getByTestId("eaten-summary")).toBeVisible();
    await expect(page.getByTestId("nutrient-chart")).toBeVisible();
    await expect(page.getByTestId("meal-kit")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("secret-key");
    await center(page, "error-notice");
    await shot(page, "09-tray-error");
    await page.evaluate(() => void (window.broken = false));
    await notice.getByRole("button", { name: "다시 시도" }).click();
    await expect(page.getByTestId("tray")).toBeVisible();
    await expect(notice).toHaveCount(0);
  });

  test("다른 방식을 고르면 깨진 식판이 저절로 돌아온다", async ({ page }) => {
    await page.addInitScript(() => {
      const real = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (window.broken) throw new Error("x");
        return real.apply(this, args);
      };
    });
    await meal(page);
    await page.evaluate(() => void (window.broken = true));
    await page.getByRole("button", { name: "다시 뽑기" }).click();
    await expect(page.getByTestId("error-notice")).toBeVisible();
    await page.evaluate(() => void (window.broken = false));
    await page.getByTestId("meal-choices").getByRole("button", { name: /조금 요리할래/ }).click();
    await expect(page.getByTestId("tray")).toBeVisible();
    await expect(page.getByTestId("error-notice")).toHaveCount(0);
  });

  test("페이지 전체가 깨지면 머리글을 남기고 알리고, 다시 시도하면 돌아온다", async ({ page }) => {
    await page.addInitScript((message) => {
      window.broken = true;
      const real = Date.parse;
      Date.parse = (s) => {
        if (window.broken && s.includes("T00:00:00+09:00")) throw new Error(message);
        return real(s);
      };
    }, SECRET);
    await page.goto("/ramen");
    const notice = page.getByTestId("error-notice");
    await expect(notice).toContainText("이 페이지를 보여 드리지 못했어요");
    await expect(page.getByRole("link", { name: "컵라면 먹은 날 첫 화면" })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("secret-key");
    await shot(page, "10-page-error");
    await axe(page);
    await page.evaluate(() => void (window.broken = false));
    await notice.getByRole("button", { name: "다시 시도" }).click();
    await expect(page.getByTestId("cup-shelf").first()).toBeVisible();
    await expect(notice).toHaveCount(0);
  });

  test("바깥 틀까지 깨져도 빈 화면이 되지 않는다", async ({ page }) => {
    await page.addInitScript((message) => {
      window.broken = true;
      Object.defineProperty(Navigator.prototype, "onLine", {
        configurable: true,
        get() {
          if (window.broken) throw new Error(message);
          return true;
        },
      });
    }, SECRET);
    await page.goto("/");
    const notice = page.getByTestId("global-error");
    await expect(notice).toContainText("화면을 열지 못했어요");
    await expect(page.locator("body")).not.toContainText("secret-key");
    await shot(page, "11-global-error");
    await axe(page);
    await page.evaluate(() => void (window.broken = false));
    await notice.getByRole("button", { name: "다시 시도" }).click();
    await expect(step(page)).toBeVisible();
  });
});

test.describe("그림 저장과 복사", () => {
  /** 그림 만들기를 멈추게 한다. window.broken을 끄면 원래대로 돌아온다. 부른 횟수는 canvas 수로 센다 */
  const stuck = (page: Page) =>
    page.addInitScript(() => {
      window.broken = true;
      const real = HTMLCanvasElement.prototype.toBlob;
      const w = window as unknown as { made: number };
      w.made = 0;
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        w.made++;
        if (!window.broken) real.apply(this, args);
      };
    });
  const made = (page: Page) => page.evaluate(() => (window as unknown as { made: number }).made);

  test("그림이 늦으면 알리고, 15초가 지나면 멈춘 뒤 다시 시도할 수 있다. 여러 번 눌러도 한 번만 만든다", async ({ page }) => {
    await page.clock.install();
    await stuck(page);
    await meal(page);
    const message = page.getByTestId("card-message");
    await page.getByRole("button", { name: "식판 이미지 저장" }).click();
    const busy = page.getByRole("button", { name: "그림 만드는 중…" });
    await expect(busy).toHaveAttribute("aria-disabled", "true");
    await expect(message).toContainText("그림을 만들고 있어요");
    await expect.poll(() => made(page)).toBe(1);
    await busy.click({ force: true });
    await busy.click({ force: true });
    await page.clock.fastForward(3_500);
    await expect(message).toContainText("평소보다 오래 걸리고 있어요");
    await center(page, "card-message");
    await shot(page, "12-image-slow");
    await page.clock.fastForward(12_000);
    await expect(message).toContainText("시간이 너무 오래 걸려 그림을 만들지 못했어요");
    expect(await made(page)).toBe(1);
    await expect(page.getByTestId("tray")).toBeVisible();
    await center(page, "card-message");
    await shot(page, "13-image-timeout");
    await axe(page);

    // 다시 시도도 실패 → 그다음에는 성공
    const retry = page.getByTestId("meal-kit").getByRole("button", { name: "다시 시도" });
    await retry.click();
    await expect.poll(() => made(page)).toBe(2);
    await page.clock.fastForward(15_500);
    await expect(message).toContainText("그림을 만들지 못했어요");
    await page.evaluate(() => void (window.broken = false));
    const download = page.waitForEvent("download");
    await retry.click();
    expect((await download).suggestedFilename()).toMatch(/\.png$/);
    await expect(message).toContainText("내려받기를 시작했어요");
    await expect(retry).toHaveCount(0);
    await expect(page.getByRole("button", { name: "식판 이미지 저장" })).toHaveAttribute("aria-disabled", "false");
  });

  test("내려받기가 막혀도 버튼이 잠기지 않는다", async ({ page }) => {
    await page.addInitScript(() => {
      window.broken = true;
      const real = URL.createObjectURL;
      URL.createObjectURL = (b) => {
        if (window.broken) throw new Error("막힘");
        return real(b);
      };
    });
    await meal(page);
    await page.getByRole("button", { name: "식판 이미지 저장" }).click();
    await expect(page.getByTestId("card-message")).toContainText("내려받지 못했어요");
    await page.evaluate(() => void (window.broken = false));
    await page.getByTestId("meal-kit").getByRole("button", { name: "다시 시도" }).click();
    await expect(page.getByTestId("card-message")).toContainText("내려받기를 시작했어요");
  });

  test("복사가 끝나지 않으면 5초 뒤 직접 복사하게 한다", async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => new Promise(() => {}) }, configurable: true }));
    await page.goto("/");
    await page.getByRole("button", { name: "이 서비스 주소 복사" }).click();
    await page.clock.fastForward(5_500);
    await expect(page.getByLabel(/복사하지 못했어요/)).toBeFocused();
    await shot(page, "14-copy-failed");
  });
});

test.describe("빈 결과와 없는 값", () => {
  const styles = /\\"styles\\":\[[^\]]*\]/g;

  test("한 방식의 메뉴가 없으면 이유와 만들 수 있는 방식을 알린다", async ({ page }) => {
    await withData(page, (h) => h.replace(styles, (s) => s.replace("buy", "xxx")));
    await page.goto("/");
    await pick(page);
    await page.getByTestId("meal-choices").getByRole("button", { name: /사서 먹을래/ }).click();
    const empty = page.getByTestId("no-meal");
    await expect(empty).toContainText("메뉴가 모자라서 한 끼를 만들 수 없어요");
    await expect(page.getByTestId("error-notice")).toHaveCount(0);
    await center(page, "no-meal");
    await shot(page, "15-no-meal");
    await axe(page);
    await empty.getByRole("button", { name: /조금 요리할래/ }).click();
    await expect(page.getByTestId("tray")).toBeVisible();
  });

  test("어느 방식도 만들 수 없으면 없다고 하고, 남은 하루는 그대로 보여 준다", async ({ page }) => {
    await withData(page, (h) => h.replace(styles, (s) => s.replace(/buy|cook|simple/g, "xxx")));
    await page.goto("/");
    await pick(page);
    await page.getByTestId("meal-choices").getByRole("button", { name: /사서 먹을래/ }).click();
    await expect(page.getByTestId("no-meal")).toContainText("다른 방식도 지금은 만들 수 없고");
    await expect(page.getByTestId("no-meal").getByRole("button")).toHaveCount(0);
    await expect(page.getByTestId("eaten-summary")).toBeVisible();
  });

  test("나트륨 값이 없는 컵은 0으로 치지 않고 계산하지 않는다", async ({ page }) => {
    await withData(page, (h) => h.replace(/(\\"name\\":\\"신라면 큰사발\\".*?\\"perPackage\\":\{.*?\\"sodiumMg\\":)[\d.]+/, "$1null"));
    await page.goto("/");
    await ready(page);
    const cup = page.getByTestId("ramen-list").getByRole("button", { name: /신라면 큰사발/ });
    await expect(cup).toContainText("나트륨 정보 없음");
    await cup.click();
    await expect(page.getByTestId("product-facts")).toContainText("정보 없음");
    await step(page).getByRole("button", { name: "19~29세" }).click();
    await step(page).getByRole("button", { name: "여성" }).click();
    const notice = page.getByTestId("no-values");
    await expect(notice).toContainText("나트륨 값이 없어요");
    await page.getByTestId("meal-choices").getByRole("button", { name: SIMPLE }).click();
    await expect(page.getByTestId("tray")).toHaveCount(0);
    await expect(page.getByTestId("rec-placeholder")).toContainText("영양값이 확인된 컵라면을 고르면");
    await expect(page.getByTestId("result")).not.toContainText(/(?<![\d,])0mg/);
    await center(page, "no-values");
    await shot(page, "16-no-values");
    await axe(page);
    await notice.getByRole("button", { name: /다른 컵라면 고르기/ }).click();
    await expect(page.getByTestId("product-facts")).toHaveCount(0);
    await page.getByTestId("ramen-list").getByRole("button", { name: /너구리/ }).first().click();
    await expect(page.getByTestId("tray")).toBeVisible();
  });

  test("고를 컵라면이 하나도 없으면 빈 목록이라고 알린다", async ({ page }) => {
    await withData(page, (h) => h.replace(/\\"ramen\\":\[[^\]]*\]/, '\\"ramen\\":[]'));
    await page.goto("/");
    await expect(page.getByTestId("no-cups")).toContainText("오류가 아니라 자료가 없는 거예요");
    await expect(page.getByTestId("no-cups").getByRole("link")).toHaveAttribute("href", "/ramen");
    await center(page, "no-cups");
    await shot(page, "17-no-cups");
    await axe(page);
  });

  test("먹은 컵라면이 목록에 없을 때의 안내", async ({ page }) => {
    await page.goto("/");
    const help = page.getByTestId("not-listed");
    await help.locator("summary").click();
    await expect(help).toContainText("다른 제품의 값으로 대신 계산하지 않아요");
    await center(page, "not-listed");
    await shot(page, "18-not-listed");
    await noOverflow(page);
  });
});

// 시험용 데이터(tests/fixtures/refresh-status.json)는 갱신에 실패한 상태다
test("갱신 실패: 첫 화면에 알리고, 어디에서 멈췄는지와 다음 시도를 적는다. 고르기와 추천은 그대로 된다", async ({ page }) => {
  await meal(page);
  await expect(page.getByTestId("data-failure")).toContainText("계산과 추천은 그대로 쓸 수 있어요");
  const status = page.getByTestId("data-status");
  await status.locator("summary").click();
  await expect(status).toContainText("GenRank 추천을 받지 못했어요");
  await expect(status).toContainText("자동으로 다시 시도해요");
  await center(page, "data-status");
  await shot(page, "20-refresh-detail");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "19-refresh-failed");
});

test("정상 화면", async ({ page }) => {
  await meal(page);
  await expect(page.getByTestId("error-notice")).toHaveCount(0);
  await center(page, "tray");
  await shot(page, "00-normal");
});
