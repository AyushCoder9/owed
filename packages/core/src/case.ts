import { addDays, type Calendar, type Day, dueDay } from "./dates";
import { type Decision, decide, type ProofNode, type Rule } from "./engine";
import { type CaseType, FACTS, type Fact, type FactKey, type FactMap, type Span, type Value } from "./facts";
import type { Money } from "./money";

export type CaseState =
  | "collecting"
  | "needs-info"
  | "nothing-owed"
  | "ready"
  | "practising"
  | "approved"
  | "sent"
  | "replied"
  | "disputed"
  | "escalated"
  | "settled"
  | "closed";

/** Where a word sits on its page, as fractions of the page, so any size of preview lines up. */
export type Word = { start: number; end: number; page: number; x: number; y: number; w: number; h: number };
export type Doc = {
  id: string;
  name: string;
  kind: "pdf" | "image" | "email" | "chat" | "voice" | "text";
  /** Text with personal details masked. The original file stays on the user's device. */
  text: string;
  words?: Word[];
  hash?: string;
  addedAt: string;
};
export type Block = { id: string; kind: "text" | "quote"; text: string; ruleId?: string };
export type Letter = { lang: string; subject: string; blocks: Block[]; editedAt: string };
export type Message = { id: string; from: "you" | "them"; text: string; on: Day; channel?: Channel };
export type Channel = "email" | "form" | "phone" | "chat";
export type PracticeTurn = { from: "company" | "you"; text: string; moveId?: string; score?: number };
export type PracticeRun = { id: string; style: string; turns: PracticeTurn[]; done: boolean };

export type Case = {
  id: string;
  type: CaseType | null;
  state: CaseState;
  createdOn: Day;
  docs: Doc[];
  facts: FactMap;
  /** Earlier values. A correction adds to this list and never erases it. */
  history: { key: FactKey; fact: Fact }[];
  decision: Decision | null;
  letter: Letter | null;
  practice: PracticeRun[];
  messages: Message[];
  /** When we asked, and when the answer is due. */
  asks: { on: Day; due: Day; kind: "claim" | "reminder" | "regulator" }[];
  settled: { amount: Money; on: Day } | null;
  log: { at: string; action: Action["type"] }[];
};

export type Action =
  | {
      type: "add-doc";
      doc: Doc;
      caseType: CaseType | null;
      facts: { key: FactKey; value: Value; start: number; end: number }[];
    }
  | { type: "remove-doc"; docId: string }
  | { type: "set-type"; caseType: CaseType }
  | { type: "set-fact"; key: FactKey; value: Value | null }
  | { type: "confirm-fact"; key: FactKey }
  | { type: "attach-proof"; key: FactKey; docId: string }
  | { type: "save-letter"; letter: Letter }
  | { type: "practise"; run: PracticeRun }
  | { type: "approve" }
  | { type: "sent"; channel: Channel; text: string }
  | { type: "reply"; id: string; text: string }
  | { type: "reminded"; text: string }
  | { type: "escalate" }
  | { type: "settle"; amount: Money }
  | { type: "close" }
  | { type: "reopen" }
  | { type: "tick" };

export type Context = { today: Day; at: string; rules: readonly Rule[] };
export class NotAllowed extends Error {
  constructor(
    readonly action: Action["type"],
    readonly state: CaseState,
  ) {
    super(`Cannot ${action} while ${state}`);
  }
}

const BEFORE_SENDING: CaseState[] = ["collecting", "needs-info", "nothing-owed", "ready", "practising", "approved"];
const WITH_THEM: CaseState[] = ["sent", "replied", "disputed", "escalated"];
/** The only moves the machine accepts. Models can suggest a move but never make one. */
const ALLOWED: Record<Action["type"], CaseState[] | "any"> = {
  "add-doc": "any",
  "remove-doc": BEFORE_SENDING,
  "attach-proof": "any",
  "confirm-fact": "any",
  tick: "any",
  "set-type": BEFORE_SENDING,
  "set-fact": [...BEFORE_SENDING, ...WITH_THEM],
  "save-letter": ["ready", "practising", "approved", ...WITH_THEM],
  practise: ["ready", "practising", "approved", ...WITH_THEM],
  approve: ["ready", "practising"],
  sent: ["approved"],
  reply: WITH_THEM,
  reminded: ["sent", "replied", "disputed"],
  escalate: ["sent", "replied", "disputed"],
  settle: ["ready", "practising", "approved", ...WITH_THEM],
  close: [...BEFORE_SENDING, ...WITH_THEM, "settled"],
  reopen: ["closed", "settled"],
};
export const canDo = (c: Case, action: Action["type"]) =>
  ALLOWED[action] === "any" || ALLOWED[action].includes(c.state);

export const newCase = (id: string, today: Day): Case => ({
  id,
  type: null,
  state: "collecting",
  createdOn: today,
  docs: [],
  facts: {},
  history: [],
  decision: null,
  letter: null,
  practice: [],
  messages: [],
  asks: [],
  settled: null,
  log: [],
});

const REMINDER_DAYS = 7;
const REGULATOR_DAYS = 30;

/** The counted rules, largest first. The first one leads the letter and sets the deadline. */
export function provenRules(c: Case, rules: readonly Rule[]): Rule[] {
  return (c.decision?.results ?? [])
    .filter((r) => r.result === "yes" && !r.coveredBy)
    .sort((a, b) => (b.amount?.sure.minor ?? 0) - (a.amount?.sure.minor ?? 0))
    .flatMap((r) => rules.find((x) => x.id === r.ruleId) ?? []);
}

function recheck(c: Case, ctx: Context): Case {
  if (!c.type) return { ...c, decision: null };
  const decision = decide(ctx.rules, c.type, c.facts, ctx.today);
  if (!BEFORE_SENDING.includes(c.state)) return { ...c, decision };
  const usable = decision.verdict === "owed" && (decision.total.length > 0 || decision.ask === null);
  const state: CaseState = usable
    ? c.state === "practising" || c.state === "approved"
      ? c.state
      : "ready"
    : decision.verdict === "need-info" || decision.verdict === "owed"
      ? "needs-info"
      : "nothing-owed";
  return { ...c, decision, state };
}

function putFact(c: Case, key: FactKey, fact: Fact): Case {
  const old = c.facts[key];
  return {
    ...c,
    facts: { ...c.facts, [key]: fact },
    history: old ? [...c.history, { key, fact: old }] : c.history,
  };
}

function validValue(key: FactKey, v: Value | null): boolean {
  if (v === null) return true;
  const def = FACTS[key];
  switch (def.kind) {
    case "bool":
      return typeof v === "boolean";
    case "minutes":
      return typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 100_000;
    case "money":
      return typeof v === "object" && "minor" in v && Number.isSafeInteger(v.minor) && v.minor >= 0;
    case "airport":
      return typeof v === "object" && "lat" in v;
    case "choice":
      return typeof v === "string" && Object.hasOwn(def.options, v);
    default:
      return typeof v === "string" && v.length > 0 && v.length <= 600;
  }
}

/** Pure: the same case, action and day always give the same result, in the browser or on the server. */
export function apply(c: Case, action: Action, ctx: Context): Case {
  if (!canDo(c, action.type)) throw new NotAllowed(action.type, c.state);
  const next = step(c, action, ctx);
  return action.type === "tick" ? next : { ...next, log: [...next.log, { at: ctx.at, action: action.type }] };
}

function step(c: Case, a: Action, ctx: Context): Case {
  switch (a.type) {
    case "add-doc": {
      let next: Case = { ...c, docs: [...c.docs.filter((d) => d.id !== a.doc.id), a.doc], type: c.type ?? a.caseType };
      for (const f of a.facts) {
        const quote = a.doc.text.slice(f.start, f.end);
        // A fact with no words behind it is thrown away, whoever suggested it.
        if (!quote.trim() || !validValue(f.key, f.value)) continue;
        // What the user told us, or confirmed, outranks anything read later.
        if (c.facts[f.key]?.confirmed) continue;
        const span: Span = { docId: a.doc.id, start: f.start, end: f.end, quote };
        next = putFact(next, f.key, { value: f.value, by: "document", span, confirmed: false, at: ctx.at });
      }
      return recheck(next, ctx);
    }
    case "remove-doc": {
      const facts = Object.fromEntries(Object.entries(c.facts).filter(([, f]) => f.span?.docId !== a.docId)) as FactMap;
      return recheck({ ...c, docs: c.docs.filter((d) => d.id !== a.docId), facts }, ctx);
    }
    case "set-type":
      return recheck({ ...c, type: a.caseType, letter: null }, ctx);
    case "set-fact": {
      if (!validValue(a.key, a.value)) throw new TypeError(`Not a valid value for ${a.key}`);
      const changed = recheck(putFact(c, a.key, { value: a.value, by: "user", confirmed: true, at: ctx.at }), ctx);
      // The letter quotes facts, so an unsent letter is rebuilt after a change.
      return BEFORE_SENDING.includes(c.state) ? { ...changed, letter: null } : changed;
    }
    case "confirm-fact": {
      const f = c.facts[a.key];
      return f ? { ...c, facts: { ...c.facts, [a.key]: { ...f, confirmed: true } } } : c;
    }
    case "attach-proof": {
      const f = c.facts[a.key],
        doc = c.docs.find((d) => d.id === a.docId);
      if (!f || !doc) return c;
      return {
        ...c,
        facts: {
          ...c.facts,
          [a.key]: { ...f, confirmed: true, span: { docId: doc.id, start: 0, end: 0, quote: doc.name } },
        },
      };
    }
    case "save-letter":
      return { ...c, letter: a.letter };
    case "practise":
      return {
        ...c,
        state: c.state === "ready" ? "practising" : c.state,
        practice: [...c.practice.filter((r) => r.id !== a.run.id), a.run],
      };
    case "approve":
      return { ...c, state: "approved" };
    case "sent": {
      const lead = provenRules(c, ctx.rules)[0];
      const due = lead
        ? dueDay(ctx.today, lead.payWithin.days, lead.payWithin.calendar as Calendar)
        : addDays(ctx.today, 14);
      return {
        ...c,
        state: "sent",
        asks: [...c.asks, { on: ctx.today, due, kind: "claim" }],
        messages: [
          ...c.messages,
          { id: `sent-${c.messages.length}`, from: "you", text: a.text, on: ctx.today, channel: a.channel },
        ],
      };
    }
    case "reply":
      return {
        ...c,
        state: "replied",
        messages: [...c.messages, { id: a.id, from: "them", text: a.text, on: ctx.today }],
      };
    case "reminded":
      return {
        ...c,
        state: "sent",
        asks: [...c.asks, { on: ctx.today, due: addDays(ctx.today, REMINDER_DAYS), kind: "reminder" }],
        messages: [...c.messages, { id: `sent-${c.messages.length}`, from: "you", text: a.text, on: ctx.today }],
      };
    case "escalate":
      return {
        ...c,
        state: "escalated",
        asks: [...c.asks, { on: ctx.today, due: addDays(ctx.today, REGULATOR_DAYS), kind: "regulator" }],
      };
    case "settle":
      return { ...c, state: "settled", settled: { amount: a.amount, on: ctx.today } };
    case "close":
      return { ...c, state: "closed" };
    case "reopen":
      return recheck({ ...c, state: c.asks.length ? "disputed" : "collecting", settled: null }, ctx);
    case "tick":
      return BEFORE_SENDING.includes(c.state) ? recheck(c, ctx) : c;
  }
}

export type Turn = "yours" | "theirs" | "back" | "done";
/** Worked out from the case every time, never stored or set by hand. */
export function whoseTurn(c: Case, today: Day): Turn {
  if (c.state === "settled") return "back";
  if (c.state === "closed" || c.state === "nothing-owed") return "done";
  if (c.state === "sent" || c.state === "escalated") return today > (c.asks.at(-1)?.due ?? today) ? "yours" : "theirs";
  return "yours";
}

export type NextStep =
  | "add"
  | "answer"
  | "none"
  | "write"
  | "send"
  | "wait"
  | "check-reply"
  | "remind"
  | "escalate"
  | "chase-regulator"
  | "done";
export function nextStep(c: Case, today: Day): { step: NextStep; on: Day | null } {
  const ask = c.asks.at(-1);
  const late = ask !== undefined && today > ask.due;
  switch (c.state) {
    case "collecting":
      return { step: "add", on: null };
    case "needs-info":
      return { step: "answer", on: null };
    case "nothing-owed":
      return { step: "none", on: null };
    case "ready":
    case "practising":
      return { step: "write", on: null };
    case "approved":
      return { step: "send", on: null };
    case "sent":
      if (!late) return { step: "wait", on: ask?.due ?? null };
      return { step: ask.kind === "reminder" ? "escalate" : "remind", on: ask.due };
    case "replied":
    case "disputed":
      return { step: "check-reply", on: null };
    case "escalated":
      return late ? { step: "chase-regulator", on: ask.due } : { step: "wait", on: ask?.due ?? null };
    case "settled":
    case "closed":
      return { step: "done", on: null };
  }
}

/** Facts that carry the decision, so we show and prove these and leave the rest out of the way. */
export function decidingFacts(c: Case): FactKey[] {
  const keys = new Set<FactKey>();
  const walk = (n: ProofNode) => {
    if (n.children) return n.children.forEach(walk);
    const cond = n.cond;
    if ("key" in cond) keys.add(cond.key);
    if (cond.op === "daysOver" || cond.op === "daysWithin") {
      keys.add(cond.from);
      if (typeof cond.to === "object") {
        keys.add(cond.to.when);
        keys.add(cond.to.on);
      } else if (cond.to !== "today") keys.add(cond.to);
    }
  };
  for (const r of c.decision?.results ?? []) if (r.result !== "no") walk(r.proof);
  if (keys.size === 0) for (const r of c.decision?.results ?? []) walk(r.proof);
  return [...keys].filter((k) => c.facts[k] !== undefined);
}

export type Evidence = { key: FactKey; fact: Fact; status: "proved" | "told"; on: Day | null };
/** What happened, in order, and which parts rest only on the user's word. */
export function evidence(c: Case): Evidence[] {
  const items = decidingFacts(c).map((key): Evidence => {
    const f = c.facts[key]!;
    return {
      key,
      fact: f,
      status: f.span ? "proved" : "told",
      on: FACTS[key].kind === "day" ? (f.value as Day | null) : null,
    };
  });
  return items.sort((a, b) => (a.on ?? "9").localeCompare(b.on ?? "9"));
}

/** One active claim per event. Two cases match when type, company and every date agree. */
export function sameEvent(a: Case, b: Case): boolean {
  if (a.id === b.id || !a.type || a.type !== b.type || [a.state, b.state].includes("closed")) return false;
  const signature = (c: Case) =>
    JSON.stringify([
      c.facts.company?.value,
      c.facts["flight.number"]?.value,
      c.facts["flight.day"]?.value,
      c.facts["payment.reference"]?.value,
      c.facts["payment.debitedOn"]?.value,
      c.facts["order.day"]?.value,
      c.facts["shop.boughtOn"]?.value,
      c.facts["charge.day"]?.value,
      c.facts["promise.dueOn"]?.value,
    ]);
  return !/^\[(null,?)+\]$/.test(signature(a)) && signature(a) === signature(b);
}
