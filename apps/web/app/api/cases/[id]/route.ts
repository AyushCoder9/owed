import { daysBetween } from "@owed/core";
import { context, guardActions, guardResult, Step } from "../../../../lib/server/actions";
import { forUser, readJson } from "../../../../lib/server/http";

type P = { id: string };
export const GET = forUser<P>(({ store, params }) => store.get(params.id));
export const POST = forUser<P>(async ({ req, store, params }) => {
  const step = await readJson(req, Step);
  guardActions(step.actions);
  const saved = await store.act(params.id, step.key, step.actions, context(step.timeZone), (c) =>
    guardResult(c, step.actions),
  );
  const c = saved.case,
    ended = step.actions.some((a) => a.type === "settle" || a.type === "close");
  if (ended && c.asks[0] && c.type && c.facts.company?.value) {
    await store.shareOutcome({
      company: String(c.facts.company.value).slice(0, 80),
      type: c.type,
      paid: c.settled !== null,
      days: Math.max(0, daysBetween(c.asks[0].on, context(step.timeZone).today)),
    });
  }
  return saved;
});
export const DELETE = forUser<P>(async ({ store, params }) => {
  await store.remove(params.id);
  return { ok: true };
});
