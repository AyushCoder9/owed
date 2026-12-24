import { type FactKey, readFacts } from "@owed/core";
import { expect } from "@playwright/test";
import { CASES } from "../evals/src/cases";
import { test } from "./helpers";

/**
 * Thirty documents, put through the real reader the way people bring them: as PDFs, as photos taken at an angle in
 * poor light, and as text. What it reads from the page must match what is printed on it.
 */
const pick = [
  1, 4, 8, 13, 42, 47, 53, 58, 64, 77, 102, 107, 113, 121, 132, 137, 141, 146, 161, 166, 171, 176, 182, 188, 194, 203,
  212, 219, 227, 236,
];
const only = process.env.ONLY?.split(",").map(Number);
const DOCS = (only ?? pick).map((n, i) => ({
  c: CASES[n]!,
  how: only ? ("photo" as const) : (["pdf", "photo", "photo", "text"] as const)[i % 4]!,
}));
const html = (text: string) =>
  `<body style="margin:0;background:#8d8478"><div id="p" style="background:#fdfcf8;width:620px;padding:44px 48px;font:19px/1.7 Georgia,serif;white-space:pre-wrap;color:#1c1c1c">${text.replace(/[&<]/g, (x) => (x === "&" ? "&amp;" : "&lt;"))}</div></body>`;

test("thirty documents are read, and every fact can be traced", async ({ page, browser, browserName }) => {
  test.skip(browserName !== "chromium", "one browser is enough for a check of the reader");
  test.setTimeout(420_000);
  const maker = await (await browser.newContext({ deviceScaleFactor: 2 })).newPage();
  let wanted = 0,
    right = 0;
  const wrong: string[] = [];
  for (const { c, how } of DOCS) {
    await maker.setContent(html(c.doc));
    let file = { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from(c.doc) as Buffer };
    if (how === "pdf")
      file = { name: "doc.pdf", mimeType: "application/pdf", buffer: await maker.pdf({ width: "720px" }) };
    if (how === "photo") {
      const tilt = ((wanted % 5) - 2) * 0.7;
      await maker.addStyleTag({
        content: `#p{transform:rotate(${tilt}deg);margin:40px 36px;filter:blur(.35px) contrast(.86);box-shadow:0 8px 40px #0008}
          body::after{content:"";position:fixed;inset:0;background:linear-gradient(115deg,#0004,transparent 45%,#fff3)}`,
      });
      file = {
        name: "photo.jpg",
        mimeType: "image/jpeg",
        buffer: await maker.screenshot({ type: "jpeg", quality: 62, fullPage: true }),
      };
    }
    // One person adding thirty files in a minute would meet our own request limit.
    await page.waitForTimeout(2500);
    await page.goto("/app/new");
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 20_000 }),
      page.getByRole("button", { name: "Choose a file" }).click({ timeout: 20_000 }),
    ]);
    await chooser.setFiles(file);
    await page.waitForURL(/\/app\/case\//, { timeout: 90_000 });
    const id = page.url().split("/").at(-1)!.split("?")[0]!;
    const saved = (await (await page.request.get(`/api/cases/${id}`)).json()).case;
    const read = saved.docs[0].text as string;
    for (const f of readFacts(c.doc).facts) {
      wanted++;
      const got = saved.facts[f.key as FactKey];
      if (JSON.stringify(got?.value) === JSON.stringify(f.value)) right++;
      else {
        if (process.env.SHOW_TEXT) wrong.push(`--- ${read}`);
        wrong.push(`${c.id} ${how} ${f.key}: ${JSON.stringify(got?.value)} instead of ${JSON.stringify(f.value)}`);
      }
    }
    // Every fact the document gave must point at real words in it.
    for (const [key, f] of Object.entries(saved.facts) as [
      string,
      { by: string; span?: { start: number; end: number; quote: string } },
    ][])
      if (f.by === "document") expect(read.slice(f.span!.start, f.span!.end), `${c.id} ${key}`).toBe(f.span!.quote);
  }
  // biome-ignore lint/suspicious/noConsole: the numbers are the point of this check.
  console.log(`read ${right} of ${wanted} facts from ${DOCS.length} documents\n${wrong.join("\n")}`);
  expect(right / wanted).toBeGreaterThanOrEqual(0.97);
});
