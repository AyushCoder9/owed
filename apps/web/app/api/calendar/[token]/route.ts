import { type CalendarEvent, nextStep, toIcs } from "@owed/core";
import { Store, schema } from "@owed/db";
import { eq } from "drizzle-orm";
import { todayIn } from "../../../../lib/server/actions";
import { app, SITE } from "../../../../lib/server/app";
import { open, Refusal } from "../../../../lib/server/http";

/** A private address for calendar apps, which cannot sign in. It shows dates and company names only. */
export const GET = open(async (req) => {
  const token =
    new URL(req.url).pathname
      .split("/")
      .at(-1)
      ?.replace(/\.ics$/, "") ?? "";
  const { db, vault } = await app();
  const [owner] = /^[a-z0-9]{16,40}$/.test(token)
    ? await db.select().from(schema.settings).where(eq(schema.settings.calendarToken, token))
    : [];
  if (!owner)
    throw new Refusal(404, "not-found", "That calendar doesn't exist.", "Copy the address again from Settings.");
  const today = todayIn(owner.timeZone);
  const events = (await new Store(db, vault, owner.userId).list()).flatMap(({ case: c }): CalendarEvent[] => {
    const { step, on } = nextStep(c, today);
    return on && step !== "done"
      ? [
          {
            id: c.id,
            on,
            title: `${c.facts.company?.value ?? "Owed"}: answer due`,
            note: "Open the case to see your next step.",
            url: `${SITE}/app/case/${c.id}`,
          },
        ]
      : [];
  });
  return new Response(toIcs(events, new Date().toISOString()), {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=3600" },
  });
});
