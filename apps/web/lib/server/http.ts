import "server-only";
import { NotAllowed } from "@owed/core";
import { NotFound, SecondClaim, type Store, takeToken } from "@owed/db";
import { z } from "zod";
import { app, currentUser, storeFor } from "./app";

export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly next: string,
  ) {
    super(message);
  }
}
/** Every error has the same shape: a code, a plain message, and what to do next. */
const problem = (status: number, code: string, message: string, next: string, extra: object = {}) =>
  Response.json({ error: { code, message, next, ...extra } }, { status, headers: { "cache-control": "no-store" } });

export function toResponse(e: unknown): Response {
  if (e instanceof Refusal) return problem(e.status, e.code, e.message, e.next);
  if (e instanceof z.ZodError)
    return problem(400, "bad-input", "Some of that didn't look right.", "Check it and try again.");
  if (e instanceof SyntaxError || e instanceof TypeError)
    return problem(400, "bad-input", "That value doesn't fit.", "Check it and try again.");
  if (e instanceof NotAllowed)
    return problem(409, "not-now", "That step isn't open yet.", "Finish the step before it, or reload the case.");
  if (e instanceof NotFound) return problem(404, "not-found", "We can't find that case.", "Go back to your cases.");
  if (e instanceof SecondClaim)
    return problem(
      409,
      "second-claim",
      "You already have a claim for this event.",
      "Open the first one and carry on there.",
      { caseId: e.caseId },
    );
  // The name only. A message could carry something private.
  console.error(
    JSON.stringify({
      level: "error",
      at: new Date().toISOString(),
      name: e instanceof Error ? e.name : "unknown",
      stack:
        e instanceof Error
          ? e.stack
              ?.split("\n")
              .slice(1, 4)
              .map((l) => l.trim())
          : undefined,
    }),
  );
  return problem(
    500,
    "our-fault",
    "Something broke on our side.",
    "Your last saved step is safe. Try again in a minute.",
  );
}

const MAX_BODY = 600_000;
export async function readJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const text = await req.text();
  if (text.length > MAX_BODY)
    throw new Refusal(
      413,
      "too-big",
      "That's too much text for one step.",
      "Split the document and add the part that matters.",
    );
  return schema.parse(JSON.parse(text));
}

/** Browsers send Origin on every write. A different site's origin means it was not our page asking. */
function sameSite(req: Request) {
  if (req.method === "GET") return;
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host"))
    throw new Refusal(403, "other-site", "That request came from another site.", "Open Owed and try again.");
}

type Handler<P> = (x: {
  req: Request;
  store: Store;
  user: NonNullable<Awaited<ReturnType<typeof currentUser>>>;
  params: P;
}) => Promise<Response | object>;
/** Wraps a route: signed-in user, same site, request limit, one error format. */
export function forUser<P = Record<string, never>>(run: Handler<P>, perMinute = 90) {
  return async (req: Request, ctx: { params: Promise<P> }) => {
    try {
      sameSite(req);
      const user = await currentUser();
      if (!user) throw new Refusal(401, "signed-out", "You're signed out.", "Sign in, or carry on as a guest.");
      const { db } = await app();
      if (!(await takeToken(db, `u:${user.id}`, perMinute, 60)))
        throw new Refusal(429, "slow-down", "That's a lot of requests.", "Wait a minute, then carry on.");
      const out = await run({ req, store: await storeFor(user.id), user, params: await ctx.params });
      return out instanceof Response ? out : Response.json(out, { headers: { "cache-control": "no-store" } });
    } catch (e) {
      return toResponse(e);
    }
  };
}
export function open(run: (req: Request) => Promise<Response | object>, perMinute = 30) {
  return async (req: Request) => {
    try {
      const { db, vault } = await app();
      const who = vault.code(req.headers.get("x-vercel-forwarded-for") ?? "local");
      if (!(await takeToken(db, `ip:${who}`, perMinute, 60)))
        throw new Refusal(429, "slow-down", "That's a lot of requests.", "Wait a minute, then carry on.");
      const out = await run(req);
      return out instanceof Response ? out : Response.json(out);
    } catch (e) {
      return toResponse(e);
    }
  };
}
