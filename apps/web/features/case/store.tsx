"use client";
import type { ReplyLabel } from "@owed/ai";
import type { Action, Case, Day } from "@owed/core";
import { createContext, type ReactNode, use } from "react";

/** Everything a case screen needs. The demo backs this with memory, the app with the server. */
export type CaseStore = {
  case: Case;
  today: Day;
  mode: "demo" | "app";
  /** This user keeps encrypted copies of their pages with us. */
  backedUp?: boolean;
  /** Runs actions in order. Resolves to false when they were refused. */
  act: (...actions: Action[]) => Promise<boolean>;
  busy: boolean;
  error: string | null;
  userName?: string;
  /** Documents the visitor can drag onto the timeline, beyond those already in the case. */
  tray?: { id: string; name: string; use: () => Promise<boolean> }[];
  sampleReply?: string;
  onTried?: (feature: number) => void;
  /** Present only when a model is connected and today's allowance is not used up. */
  improve?: (kind: "letter" | "reply", text: string) => Promise<string | null>;
  /** A larger model's reading of a reply the checker isn't sure about. */
  readReply?: (text: string) => Promise<{ label: ReplyLabel; quote: string } | null>;
  /** Rewords the practice company's next line to fit what was just said. */
  reword?: (line: string, said: string) => Promise<string | null>;
  /** The app puts its "add a document" control here. */
  addMore?: ReactNode;
  jump?: (days: number) => void;
};
const Ctx = createContext<CaseStore | null>(null);
export const CaseProvider = ({ store, children }: { store: CaseStore; children: ReactNode }) => (
  <Ctx value={store}>{children}</Ctx>
);
export function useCase(): CaseStore {
  const store = use(Ctx);
  if (!store) throw new Error("CaseProvider is missing");
  return store;
}
