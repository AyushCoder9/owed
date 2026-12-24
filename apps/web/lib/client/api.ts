import type { Action, Case } from "@owed/core";
import type { Features } from "../server/features";

export type ApiProblem = { code: string; message: string; next: string; caseId?: string };
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ApiProblem,
  ) {
    super(problem.message);
  }
}
const OFFLINE: ApiProblem = {
  code: "offline",
  message: "We can't reach Owed.",
  next: "Check your connection and try again.",
};

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; form?: FormData } = {},
): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method: init.method ?? (init.body || init.form ? "POST" : "GET"),
    headers: init.body ? { "content-type": "application/json" } : {},
    body: init.form ?? (init.body ? JSON.stringify(init.body) : undefined),
  }).catch(() => {
    throw new ApiError(0, OFFLINE);
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? OFFLINE);
  return data as T;
}
export type Saved = { case: Case; version: number };
export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
/** The key is made once per attempt, so a retry after a lost answer is never applied twice. */
export async function sendActions(id: string | null, actions: Action[]): Promise<Saved> {
  const body = { key: crypto.randomUUID(), actions, timeZone: timeZone() };
  const path = id ? `cases/${id}` : "cases";
  try {
    return await api<Saved>(path, { body });
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 0) throw e;
    await new Promise((r) => setTimeout(r, 800));
    return api<Saved>(path, { body });
  }
}
export type Me = {
  name: string;
  email: string | null;
  guest: boolean;
  used: number;
  allowance: number;
  features: Features;
  settings: {
    lang: "en" | "hi";
    timeZone: string;
    notify: boolean;
    shareOutcomes: boolean;
    backup: boolean;
    country: "IN" | "EU" | "US" | "other" | null;
    calendarToken: string;
    inboundToken: string;
    hasModelKey: boolean;
  };
};
export const errorText = (e: unknown) =>
  e instanceof ApiError ? `${e.problem.message} ${e.problem.next}` : "Something went wrong. Try again.";
export const localDay = () => new Date().toLocaleDateString("en-CA");
