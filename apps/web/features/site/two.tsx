"use client";
import type { ReactNode } from "react";
import { useLang } from "../../lib/i18n";

/** Shows a page in the chosen language, and switches at once when the language does. */
export function Two({ en, hi }: { en: ReactNode; hi: ReactNode }) {
  return useLang().lang === "hi" ? hi : en;
}
