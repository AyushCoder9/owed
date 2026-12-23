import { expect, test } from "@playwright/test";
import { paste, UPI } from "./helpers";

test("a passkey turns a guest into an account, and signs back in", async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await paste(page, UPI);
  await page.goto("/sign-in");
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByRole("button", { name: "Use a passkey" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("link", { name: /Northgate/ })).toBeVisible();
  await expect(page.getByText("You're a guest")).toHaveCount(0);
  await context.clearCookies();
  await page.goto("/sign-in");
  await page.getByRole("radio", { name: "I have an account" }).click();
  await page.getByRole("button", { name: "Sign in with a passkey" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("link", { name: /Northgate/ })).toBeVisible();
});
