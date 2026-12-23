import { expect } from "@playwright/test";
import { test } from "./helpers";

test("the whole claim can be made with a keyboard", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari tabs to links only when a system setting is on");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the demo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("tab", { name: "Answer" }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Letter" })).toBeFocused();
  const send = page.getByTestId("send");
  for (let i = 0; i < 40 && !(await send.evaluate((el) => el === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(send).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("turn")).toHaveText("Their turn");
});
