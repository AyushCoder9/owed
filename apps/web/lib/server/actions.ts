import "server-only";
import { checkLetter } from "@owed/ai";
import { type Action, CASE_TYPES, type Case, type CaseType, type FactKey, isDay, isFactKey } from "@owed/core";
import { RULES } from "@owed/rules";
import { z } from "zod";
import { Refusal } from "./http";

const id = z.string().min(1).max(80);
const Money = z.object({ minor: z.number().int().min(0).max(1e13), currency: z.string().regex(/^[A-Z]{3}$/) });
const Airport = z.object({
  code: z.string().length(3),
  city: z.string().max(80),
  country: z.string().length(2),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const Value = z.union([z.string().max(600), z.number().finite(), z.boolean(), Money, Airport]);
const Key = z.string().refine((k): k is FactKey => isFactKey(k));
const Type = z.enum(Object.keys(CASE_TYPES) as [CaseType, ...CaseType[]]);
const pos = z.number().int().min(0).max(200_000);
const frac = z.number().min(-0.1).max(1.2);
const Doc = z.object({
  id,
  name: z.string().min(1).max(200),
  kind: z.enum(["pdf", "image", "email", "chat", "voice", "text"]),
  text: z.string().max(100_000),
  addedAt: z.string().max(40),
  hash: z.string().max(100).optional(),
  words: z
    .array(
      z.object({ start: pos, end: pos, page: z.number().int().min(0).max(50), x: frac, y: frac, w: frac, h: frac }),
    )
    .max(4000)
    .optional(),
});
const text = z.string().min(1).max(20_000);
const Letter = z.object({
  lang: z.enum(["en", "hi"]),
  subject: z.string().max(300),
  editedAt: z.string().max(40),
  blocks: z
    .array(
      z.object({
        id,
        kind: z.enum(["text", "quote"]),
        text: z.string().max(4000),
        ruleId: z.string().max(80).optional(),
      }),
    )
    .max(40),
});
const Run = z.object({
  id,
  style: z.enum(["honest", "slow", "deflecting", "inventing", "false-payment"]),
  done: z.boolean(),
  turns: z
    .array(
      z.object({
        from: z.enum(["company", "you"]),
        text: z.string().max(2000),
        moveId: id.optional(),
        score: z.number().min(0).max(1).optional(),
      }),
    )
    .max(12),
});

const ActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("add-doc"),
    doc: Doc,
    caseType: Type.nullable(),
    facts: z.array(z.object({ key: Key, value: Value, start: pos, end: pos })).max(80),
  }),
  z.object({ type: z.literal("remove-doc"), docId: id }),
  z.object({ type: z.literal("set-type"), caseType: Type }),
  z.object({ type: z.literal("set-fact"), key: Key, value: Value.nullable() }),
  z.object({ type: z.literal("confirm-fact"), key: Key }),
  z.object({ type: z.literal("attach-proof"), key: Key, docId: id }),
  z.object({ type: z.literal("save-letter"), letter: Letter }),
  z.object({ type: z.literal("practise"), run: Run }),
  z.object({ type: z.literal("approve") }),
  z.object({ type: z.literal("sent"), channel: z.enum(["email", "form", "phone", "chat"]), text }),
  z.object({ type: z.literal("reply"), id, text }),
  z.object({ type: z.literal("reminded"), text }),
  z.object({ type: z.literal("escalate") }),
  z.object({ type: z.literal("settle"), amount: Money }),
  z.object({ type: z.literal("close") }),
  z.object({ type: z.literal("reopen") }),
  z.object({ type: z.literal("tick") }),
]);
const zone = z
  .string()
  .max(60)
  .refine((z) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: z });
      return true;
    } catch {
      return false;
    }
  });
export const Step = z.object({
  key: z.string().min(8).max(80),
  actions: z.array(ActionSchema).min(1).max(60) as unknown as z.ZodType<Action[]>,
  timeZone: zone,
});

export function todayIn(timeZone: string, now = new Date()): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    now,
  );
  return isDay(day) ? day : now.toISOString().slice(0, 10);
}
export const context = (timeZone: string) => ({ today: todayIn(timeZone), at: new Date().toISOString(), rules: RULES });

const MAX_TEXT = 400_000;
/** Checked on the server too, because the browser's own checks can be skipped. */
export function guardActions(actions: Action[]) {
  if (actions.reduce((n, a) => n + (a.type === "add-doc" ? a.doc.text.length : 0), 0) > MAX_TEXT)
    throw new Refusal(413, "too-big", "That's too much text for one step.", "Add fewer pages.");
}
export function guardResult(c: Case, actions: Action[]) {
  if (
    c.letter &&
    actions.some((a) => a.type === "save-letter" || a.type === "sent") &&
    checkLetter(c.letter, c, RULES).some((p) => p.kind === "changed-quote")
  ) {
    throw new Refusal(
      422,
      "changed-quote",
      "A quote in the letter no longer matches its source.",
      "Reload the letter to restore it.",
    );
  }
}
