import type { Page } from "@playwright/test";

/** 「내 기준으로 맞추기」를 펼친다. 이미 펼쳐져 있거나 저장한 기준을 쓰는 중이면 그대로 둔다 */
export async function openFit(page: Page) {
  const fit = page.getByTestId("fit-toggle");
  if ((await fit.count()) && (await fit.getAttribute("aria-expanded")) === "false") await fit.click();
}
/** 나이대·성별을 고른다. 하루 기준과 견주는 화면은 이때부터 나온다 */
export async function choosePerson(page: Page, age = "19~29세", sex = "여성") {
  await openFit(page);
  await page.getByRole("button", { name: age, exact: true }).click();
  await page.getByRole("button", { name: sex, exact: true }).click();
}
