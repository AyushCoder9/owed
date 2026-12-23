import { context, guardActions, guardResult, Step } from "../../../lib/server/actions";
import { forUser, readJson } from "../../../lib/server/http";

export const GET = forUser(async ({ store }) => ({ cases: await store.list() }));
export const POST = forUser(async ({ req, store }) => {
  const step = await readJson(req, Step);
  guardActions(step.actions);
  if ((await store.settings()).timeZone !== step.timeZone) await store.saveSettings({ timeZone: step.timeZone });
  return store.act(null, step.key, step.actions, context(step.timeZone), (c) => guardResult(c, step.actions));
});
