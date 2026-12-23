"use client";
import type { Lang, Text } from "@owed/core";
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (x: Text) => string };
const LangContext = createContext<Ctx | null>(null);

export function LangProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, set] = useState<Lang>(initial);
  const setLang = useCallback((l: Lang) => {
    set(l);
    // biome-ignore lint/suspicious/noDocumentCookie: the server reads this on the next visit, and Cookie Store is not in Safari.
    document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`;
    document.documentElement.lang = l;
  }, []);
  // Says the page is live. Tests wait for it, because a tap before this point does nothing.
  useEffect(() => {
    document.documentElement.dataset.ready = "";
  }, []);
  const value = useMemo(() => ({ lang, setLang, t: (x: Text) => x[lang] }), [lang, setLang]);
  return <LangContext value={value}>{children}</LangContext>;
}
export function useLang(): Ctx {
  const ctx = use(LangContext);
  if (!ctx) throw new Error("LangProvider is missing");
  return ctx;
}
/** Shorthand for a bilingual string. */
export const tx = (en: string, hi: string): Text => ({ en, hi });
