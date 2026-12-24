import { expect } from "@playwright/test";
import { pickSample, tab, test } from "./helpers";

/**
 * Pictures of the main screens, compared with the approved ones in this folder.
 * Fonts draw differently on each system, so they are kept for Linux, where the checks run.
 * After a change you meant to make: run the "Update pictures" workflow and look at what it changed.
 */
const LOOKS = [
  { name: "light", colorScheme: "light", lang: "en" },
  { name: "dark", colorScheme: "dark", lang: "en" },
  { name: "hindi", colorScheme: "light", lang: "hi" },
] as const;
for (const look of LOOKS)
  test(`screens look as approved, ${look.name}`, async ({ page, baseURL }) => {
    test.skip(!process.env.PICTURES, "pictures are compared on Linux only");
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: look.colorScheme, reducedMotion: "reduce" });
    await page.context().addCookies([{ name: "lang", value: look.lang, url: baseURL! }]);
    const shot = async (name: string) => {
      await page.waitForTimeout(500);
      await expect(page).toHaveScreenshot(`${look.name}-${name}.png`, {
        maxDiffPixelRatio: 0.01,
        animations: "disabled",
      });
    };
    await page.goto("/");
    await shot("home");
    await pickSample(page, look.lang === "hi" ? /पेरिस/ : /Flight to Paris/);
    const bench = page.getByTestId("bench");
    const names =
      look.lang === "hi"
        ? ["प्रमाण", "अभ्यास", "पत्र", "तारीख़ें", "जवाब"]
        : ["Proof", "Practise", "Letter", "Dates", "Reply"];
    for (const [i, id] of ["proof", "practise", "letter", "dates", "reply"].entries()) {
      await tab(page, names[i]!);
      await bench.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await expect(bench).toHaveScreenshot(`${look.name}-${id}.png`, {
        maxDiffPixelRatio: 0.01,
        animations: "disabled",
      });
    }
    for (const path of ["/help", "/sign-in", "/app/new"]) {
      await page.goto(path);
      if (path.startsWith("/app")) await expect(page.locator(".skeleton")).toHaveCount(0);
      await shot(path.slice(1).replace("/", "-"));
    }
  });
