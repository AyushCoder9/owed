import { expect } from "@playwright/test";
import { answer, paste, tab, test, UPI } from "./helpers";

const FILES = new URL("./files/", import.meta.url).pathname;
const choose = async (page: import("@playwright/test").Page, file: string) => {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Choose a file" }).click(),
  ]);
  await chooser.setFiles(FILES + file);
  await page.waitForURL(/\/app\/case\//, { timeout: 45_000 });
};

test("a guest goes from a pasted message to money back", async ({ page }) => {
  await paste(page, UPI);
  await expect(page.getByTestId("verdict")).toContainText("₹700");
  await tab(page, "Letter");
  await expect(page.locator(".letter")).toContainText("₹100/- per day if delay is beyond T + 1 day.");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("turn")).toHaveText("Their turn");
  await tab(page, "Reply");
  await page.getByLabel("Paste their reply").fill("Our policy says claims must be made within 24 hours.");
  await page.getByRole("button", { name: "Check it" }).click();
  await expect(page.getByTestId("reply-flag")).toContainText("We cannot find this policy");
  await page.reload();
  await expect(page.getByTestId("turn")).toHaveText("Your turn");
  await tab(page, "Reply");
  await page.getByRole("button", { name: "I got the money" }).click();
  await page.getByRole("button", { name: "It's back with me" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Back with you");
  await page.getByRole("link", { name: "All cases" }).click();
  await expect(page.getByText("₹700 already back with you")).toBeVisible();
});

test("a photo is read on the device and never uploaded", async ({ page, baseURL }) => {
  let largest = 0;
  const outside: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") largest = Math.max(largest, r.postDataBuffer()?.length ?? 0);
    const u = new URL(r.url());
    if (u.protocol.startsWith("http") && u.origin !== new URL(baseURL!).origin) outside.push(u.host);
  });
  await page.goto("/app/new");
  await choose(page, "bank-photo.jpg");
  await expect(page.locator(".fact-value", { hasText: "₹2,450" })).toBeVisible();
  await expect(page.locator(".page .box").first()).toBeVisible();
  expect(largest).toBeLessThan(20_000);
  expect(outside).toEqual([]);
  await expect(page.getByTestId("question")).toContainText("Has your bank put the money back?");
  await answer(page, "No");
  await expect(page.getByTestId("verdict")).toContainText("You are owed");
});

test("a PDF is read with its layout", async ({ page }) => {
  await page.goto("/app/new");
  await choose(page, "delay-notice.pdf");
  await expect(page.locator(".fact-value", { hasText: "3 hours 10 minutes" })).toBeVisible();
  await answer(page, "No");
  await expect(page.getByTestId("verdict")).toContainText("€400");
});

test("a file it can't open gets a useful message", async ({ page }) => {
  await page.goto("/app/new");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Choose a file" }).click(),
  ]);
  await chooser.setFiles({ name: "x.zip", mimeType: "application/zip", buffer: Buffer.from("PK") });
  await expect(page.getByRole("alert").filter({ hasText: "We can't open that kind of file" })).toBeVisible();
});

test("a guest signs up and keeps their case, then signs out and in", async ({ page }) => {
  await paste(page, UPI);
  await page.goto("/sign-in");
  const email = `t${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`;
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create the account" }).click();
  await page.waitForURL(/\/app$/);
  await expect(page.getByRole("link", { name: /Northgate Bank/ })).toBeVisible();
  await expect(page.getByText("You're a guest")).toHaveCount(0);
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/$/);
  await page.goto("/sign-in");
  await page.getByRole("radio", { name: "I have an account" }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/app$/);
  await page.getByRole("link", { name: /Northgate Bank/ }).click();
  await tab(page, "Letter");
  await expect(page.getByRole("textbox", { name: "Paragraph" }).last()).toHaveValue(/Asha Rao/);
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByLabel("Type DELETE to go ahead").fill("DELETE");
  await page.getByRole("button", { name: "Erase everything" }).click();
  await page.waitForURL(/\/$/);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "What do they owe you?" })).toBeVisible();
});

test("somewhere without a checked law falls back to a written promise", async ({ page }) => {
  await page.goto("/app/new");
  await page.getByRole("button", { name: "Missing or wrong items" }).click();
  await page.waitForURL(/\/app\/case\//);
  for (let i = 0; i < 6 && !(await page.getByText("We don't have a checked law for this").isVisible()); i++) {
    const q = page.getByTestId("question");
    await expect(q).toBeVisible();
    const before = await q.innerText();
    if (await q.getByRole("radio", { name: "Somewhere else" }).isVisible()) await answer(page, "Somewhere else");
    else await q.getByRole("button", { name: "I don't know" }).click();
    // The question can go away between looking and reading, which counts as moving on.
    await expect.poll(() => q.innerText({ timeout: 500 }).catch(() => "")).not.toBe(before);
  }
  await expect(page.getByText("We don't have a checked law for this")).toBeVisible();
  await page.getByRole("radio", { name: "Yes" }).click();
  await expect(page.getByTestId("question")).toBeVisible();
});

test("subscriptions are found without sending the statement", async ({ page }) => {
  await page.goto("/app/subscriptions");
  await page
    .getByLabel("Or paste the lines")
    .fill("14 Sep 2026 Streamly 499.00\n14 Oct 2026 Streamly 499.00\n14 Nov 2026 Streamly 649.00");
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") sent.push(r.url());
  });
  await page.getByRole("button", { name: "Find subscriptions" }).click();
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);
  await expect(page.getByText(/no repeating payments|Streamly/).first()).toBeVisible();
});
