import { expect, test } from "@playwright/test";
import { clean, paste, tab, UPI } from "./helpers";

for (const theme of ["light", "dark"] as const) {
  test(`every screen passes the accessibility check, ${theme}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    for (const path of [
      "/",
      "/rules",
      "/quality",
      "/help",
      "/status",
      "/privacy",
      "/terms",
      "/changelog",
      "/sign-in",
      "/app/new",
      "/app/settings",
      "/app/subscriptions",
      "/app/outcomes",
    ]) {
      await page.goto(path);
      if (path.startsWith("/app")) await expect(page.locator(".skeleton")).toHaveCount(0);
      await clean(page, path);
    }
    await paste(page, UPI);
    await expect(page.getByTestId("verdict")).toContainText("₹700");
    for (const t of ["Answer", "Proof", "Practise", "Letter", "Dates", "Reply"]) {
      await tab(page, t);
      await clean(page, t);
    }
    await page.goto("/app");
    await expect(page.getByRole("link", { name: /Northgate/ })).toBeVisible();
    await clean(page, "hall");
  });
}

test("no page logs an error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const path of ["/", "/rules", "/quality", "/help", "/status", "/app", "/app/settings"]) {
    await page.goto(path);
    await page.waitForTimeout(600);
  }
  expect(errors).toEqual([]);
});
