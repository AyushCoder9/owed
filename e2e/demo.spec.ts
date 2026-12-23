import { expect } from "@playwright/test";
import { fits, pickSample, tab, test } from "./helpers";

test("a visitor can try all sixteen features", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("verdict")).toContainText("€400");
  await pickSample(page, /Flight to Paris/);
  await page.getByRole("button", { name: "These are right" }).click();

  const slider = page.getByRole("slider", { name: "Late on arrival" });
  await slider.focus();
  for (let i = 0; i < 3; i++) await slider.press("ArrowLeft");
  await expect(page.getByTestId("whatif")).toContainText("Nothing would be owed");
  await expect(page.getByTestId("verdict")).toContainText("€400");

  await pickSample(page, /Refund promised/);
  await tab(page, "Proof");
  await page.getByRole("button", { name: "Attach a document" }).click();
  await page.getByRole("menuitem", { name: "courier-receipt.jpg" }).click();
  await expect(page.getByText("Everything that matters has proof")).toBeVisible();

  await tab(page, "Practise");
  await page.getByRole("button", { name: /Makes up policy/ }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Show a strong answer" }).click();
    await page.getByRole("button", { name: "Answer", exact: true }).click();
  }
  await expect(page.getByTestId("practice-score")).toContainText("100%");

  await tab(page, "Letter");
  const opening = page.getByRole("textbox", { name: "Paragraph" }).nth(1);
  await opening.fill("Please pay €900.");
  await expect(page.getByText("This amount isn't in your facts or the rule")).toBeVisible();
  await expect(page.getByTestId("send")).toBeDisabled();
  await opening.fill("Please refund €129.");
  await page.getByTestId("send").click();
  await expect(page.getByTestId("turn")).toHaveText("Their turn");

  await tab(page, "Dates");
  await page.getByRole("button", { name: "Jump forward 14 days" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Their turn");
  await page.getByRole("button", { name: "Jump forward 14 days" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Your turn");
  await expect(page.getByText("Time to remind them")).toBeVisible();

  await tab(page, "Reply");
  await page.getByRole("button", { name: "Use the sample reply" }).click();
  await expect(page.getByTestId("reply-flag")).toContainText("They avoid the question");
  await page.getByRole("button", { name: "I got the money" }).click();
  await page.getByRole("button", { name: "It's back with me" }).click();
  await expect(page.getByTestId("turn")).toHaveText("Back with you");

  for (const t of ["Unpaid work", "What works", "Subscriptions"]) await page.getByRole("tab", { name: t }).click();
  await expect(page.getByTestId("subscriptions")).toContainText("Reelhouse Premium");
  await page.getByRole("tab", { name: "Your data" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.locator(".tried summary")).toContainText("16/16");
});

test("it says no when nothing is owed", async ({ page }) => {
  await page.goto("/");
  await pickSample(page, /Coat/);
  await expect(page.getByTestId("verdict")).toHaveText("Nothing is owed here");
  await tab(page, "Letter");
  await expect(page.getByText("There is no letter to write yet")).toBeVisible();
});

test("a tag on the belt opens its case", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator(".belt-tag", { hasText: "Flight to Paris" }).click();
  await expect(page.getByTestId("bench")).toBeInViewport();
});

test("Hindi works from end to end", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "हिन्दी में बदलें" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("जो आपका है, लौटकर आता है।");
  await tab(page, "पत्र");
  await page.getByRole("radio", { name: "हिन्दी" }).click();
  await expect(page.getByRole("textbox", { name: "अनुच्छेद" }).nth(1)).toHaveValue(/€400/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
});

test("nothing spills sideways at 320 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["/", "/rules", "/quality", "/sign-in", "/app/new", "/privacy"]) {
    await page.goto(path);
    await page.waitForTimeout(300);
    await fits(page);
  }
  await page.goto("/");
  for (const t of ["Proof", "Practise", "Letter", "Dates", "Reply"]) {
    await tab(page, t);
    await fits(page);
  }
});
