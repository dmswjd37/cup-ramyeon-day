import { defineConfig, devices } from "@playwright/test";

/** 3218: 고정된 데이터로 만든 화면(기능 회귀), 3219: 실제 데이터로 만든 화면(주소·갱신 상태) */
const FIXTURE = "http://localhost:3218";
const LIVE = "http://localhost:3219";
const desktop = devices["Desktop Chrome"];
const mobile = devices["Pixel 7"];

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // 자동 갱신에서는 느린 서버의 일시적인 실패 한 번 때문에 멈추지 않게 한다. 두 번 실패하면 멈춘다
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { locale: "ko-KR" },
  projects: [
    { name: "desktop-chromium", testMatch: ["shelf.spec.ts", "flow.spec.ts", "kit.spec.ts", "shake.spec.ts", "stability.spec.ts", "usability.spec.ts", "revisit.spec.ts", "genrank-links.spec.ts"], use: { ...desktop, baseURL: FIXTURE } },
    { name: "mobile-chromium", testMatch: ["flow.spec.ts", "kit.spec.ts", "mobile.spec.ts", "shake.spec.ts", "stability.spec.ts", "usability.spec.ts", "revisit.spec.ts", "genrank-links.spec.ts"], use: { ...mobile, baseURL: FIXTURE } },
    { name: "live-desktop", testMatch: ["pages.spec.ts", "genrank-links.spec.ts"], use: { ...desktop, baseURL: LIVE } },
    { name: "live-mobile", testMatch: ["pages.spec.ts", "mobile.spec.ts", "genrank-links.spec.ts"], use: { ...mobile, baseURL: LIVE } },
  ],
  webServer: [
    { command: "npm run start -- -p 3218", url: FIXTURE, env: { APP_FIXTURE: "1" }, reuseExistingServer: false, timeout: 120_000 },
    { command: "npm run start -- -p 3219", url: LIVE, env: { APP_FIXTURE: "" }, reuseExistingServer: false, timeout: 120_000 },
  ],
});
