import { AxeBuilder } from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

/** Every visit waits until the page can answer a tap. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      await page.locator("html[data-ready]").waitFor({ state: "attached" });
      return response;
    };
    await use(page);
  },
});

export const tab = (page: Page, name: string) => page.getByTestId("bench").getByRole("tab", { name }).click();
export const pickSample = async (page: Page, name: RegExp) => {
  await page.locator(".demo-bar").getByRole("radio", { name }).click();
};
export async function paste(page: Page, text: string) {
  await page.goto("/app/new");
  await page.getByLabel("Or paste the message").fill(text);
  await page.getByRole("button", { name: "Check it" }).click();
  await page.waitForURL(/\/app\/case\//);
}
export const answer = (page: Page, reply: string) =>
  page.getByTestId("question").getByRole("radio", { name: reply, exact: true }).click();
export async function clean(page: Page, what: string) {
  await page.waitForTimeout(700); // Let entrance fades finish, so contrast is measured on the settled page.
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.map(
      (v) =>
        `${what}: ${v.id} at ${v.nodes
          .map((n) => n.target.join(" "))
          .slice(0, 4)
          .join(" | ")}`,
    ),
  ).toEqual([]);
}
export const fits = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0);
export const UPI =
  "Bank: Northgate Bank\nRs 2,450.00 debited on 01-Dec-2026 for UPI transfer to a beneficiary. UPI Ref 633512907714.\nTransaction failed. The beneficiary was not credited.\nRs 2,450.00 reversed on 09-Dec-2026.";
