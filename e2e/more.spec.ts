import { expect } from "@playwright/test";
import { clean, paste, tab, test, UPI } from "./helpers";

test("the official texts can be searched", async ({ page }) => {
  await page.goto("/rules");
  const box = page.getByTestId("law-search");
  await box.getByLabel("Search the official texts").fill("they would not let me on the plane, it was overbooked");
  await box.getByRole("radio", { name: "European Union" }).click();
  await box.getByRole("button", { name: "Search" }).click();
  await expect(box.locator(".hit").first()).toContainText(/boarding/i, { timeout: 30_000 });
  await box.getByRole("radio", { name: "United States" }).click();
  await expect(box.locator(".hit").first()).toContainText(/US|Federal|CFR/);
  await clean(page, "search results");
});

test("a company can be looked up", async ({ page }) => {
  await page.goto("/app/outcomes");
  const box = page.getByTestId("company");
  await box.getByLabel("Look up a company").fill("IndiGo");
  await box.getByRole("button", { name: "Look it up" }).click();
  await expect(box.getByRole("link", { name: "AirSewa" })).toBeVisible({ timeout: 30_000 });
  await box.getByLabel("Look up a company").fill("Nobody Ltd");
  await box.getByRole("button", { name: "Look it up" }).click();
  await expect(box).toContainText("We hold nothing on Nobody Ltd yet");
});

test("backed-up pages open on another device, and turning backup off erases them", async ({ page, browser }) => {
  await page.goto("/app/settings");
  await page.getByText("Keep encrypted copies of my pages").click();
  await expect(page.getByRole("switch", { name: "Keep encrypted copies of my pages" })).toBeChecked();
  await page.goto("/app/new");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Choose a file" }).click(),
  ]);
  const saved = page.waitForResponse((r) => r.url().includes("/api/backup/") && r.request().method() === "PUT");
  await chooser.setFiles(new URL("./files/delay-notice.pdf", import.meta.url).pathname);
  await page.waitForURL(/\/app\/case\//);
  expect((await saved).status()).toBe(200);
  const address = page.url().split("?")[0]!;

  const other = await browser.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } });
  const second = await other.newPage();
  await second.goto(address);
  await expect(second.locator(".page img").first()).toBeVisible();

  await page.goto("/app/settings");
  await page.getByText("Keep encrypted copies of my pages").click();
  await expect(page.getByRole("switch", { name: "Keep encrypted copies of my pages" })).not.toBeChecked();
  const third = await browser.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } });
  const last = await third.newPage();
  await last.goto(address);
  await expect(last.getByTestId("verdict")).toBeVisible();
  await expect(last.locator(".page img")).toHaveCount(0);
  await other.close();
  await third.close();
});

test("a saved country answers the first question", async ({ page }) => {
  await page.goto("/app/settings");
  await page.getByRole("radio", { name: "Somewhere else" }).click();
  await expect(page.getByRole("radio", { name: "Somewhere else" })).toBeChecked();
  await page.goto("/app/new");
  await page.getByRole("button", { name: "Missing or wrong items" }).click();
  await page.waitForURL(/\/app\/case\//);
  await expect(page.getByRole("radio", { name: "Somewhere else" })).toHaveCount(0);
});

test("other devices can be signed out", async ({ page, browser }) => {
  await page.goto("/sign-in");
  const email = `d${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`;
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill("correct horse battery");
  await page.getByRole("button", { name: "Create the account" }).click();
  await page.waitForURL(/\/app$/);
  const other = await browser.newContext(),
    second = await other.newPage();
  await second.goto("/sign-in");
  await second.locator("html[data-ready]").waitFor({ state: "attached" });
  await second.getByRole("radio", { name: "I have an account" }).click();
  await second.getByLabel("Email", { exact: true }).fill(email);
  await second.getByLabel("Password").fill("correct horse battery");
  await second.getByRole("button", { name: "Sign in", exact: true }).click();
  await second.waitForURL(/\/app$/);

  await page.goto("/app/settings");
  const list = page.getByTestId("devices");
  await expect(list.locator("li")).toHaveCount(2);
  await list.getByRole("button", { name: "Sign it out" }).click();
  await expect(list.locator("li")).toHaveCount(1);
  expect((await other.request.get("/api/me")).status()).toBe(401);
  expect((await page.request.delete("/api/me", { headers: { origin: new URL(page.url()).origin } })).status()).toBe(
    200,
  );
  await other.close();
});

test("a message in someone's own words finds its kind of case", async ({ page }) => {
  await paste(page, "They approved the designs, I delivered the files and the client hasn't paid me since.");
  await expect(page.getByText("What is this about?")).toHaveCount(0);
  await expect(page.getByTestId("question")).toBeVisible();
});

test("a reply in unusual words is still read, and says it is a guess", async ({ page }) => {
  await paste(page, UPI);
  await tab(page, "Letter");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("turn")).toHaveText("Their turn");
  await tab(page, "Reply");
  await page.getByLabel("Paste their reply").fill("Only gold members are covered under the scheme we operate.");
  await page.getByRole("button", { name: "Check it" }).click();
  await expect(page.getByTestId("reply-flag")).toContainText(/best reading|Nothing stands out/);
});

test("every public page reads in Hindi, and switches at once", async ({ page }) => {
  for (const path of ["/help", "/privacy", "/terms", "/quality", "/status", "/changelog"]) {
    await page.goto(path);
    await page.context().addCookies([{ name: "lang", value: "hi", url: page.url() }]);
    await page.goto(path);
    await expect(page.locator("h1")).toHaveText(/[\u0900-\u097f]/);
    // Names and codes stay in Latin letters. Whole English sentences should not remain.
    const english = await page
      .locator("main p, main li, main td, main h2")
      .evaluateAll((els) =>
        els.map((e) => e.textContent ?? "").filter((t) => /[a-z]{4,}/.test(t) && !/[\u0900-\u097f]/.test(t)),
      );
    expect(english, path).toEqual([]);
    await page.context().clearCookies({ name: "lang" });
  }
  await page.goto("/help");
  await page.getByRole("button", { name: "हिन्दी में बदलें" }).click();
  await expect(page.locator("h1")).toHaveText("मदद");
});
