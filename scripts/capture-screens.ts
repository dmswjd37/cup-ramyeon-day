/** 화면 캡처: npm run start -- -p 3219 가 떠 있어야 한다. 결과는 docs/screenshots/ */
import { chromium, devices } from "@playwright/test";
(async () => {
  const b = await chromium.launch();
  for (const [name, opts] of [["mobile", devices["Pixel 7"]], ["desktop", { viewport: { width: 1280, height: 900 } }]] as const) {
    const p = await b.newPage({ ...opts, locale: "ko-KR" });
    await p.goto("http://localhost:3219/");
    await p.screenshot({ path: `docs/screenshots/1-setup-empty-${name}.png`, fullPage: true });
    const step = p.getByTestId("profile-step");
    await step.getByRole("button", { name: "19~29세" }).click();
    await step.getByRole("button", { name: "여성" }).click();
    await p.getByTestId("ramen-list").getByRole("button").first().click();
    await p.waitForTimeout(700);
    await p.screenshot({ path: `docs/screenshots/1-setup-done-${name}.png`, fullPage: true });
    await p.getByTestId("profile-done").click();
    await p.waitForTimeout(900);
    await p.screenshot({ path: `docs/screenshots/2-result-open-${name}.png` });
    await p.getByRole("button", { name: /조금 요리할래/ }).click();
    await p.waitForTimeout(200);
    await p.screenshot({ path: `docs/screenshots/3-result-${name}.png`, fullPage: true });
    await p.close();
  }
  await b.close();
})();
