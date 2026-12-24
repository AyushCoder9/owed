import "server-only";
import type { Lang, Text } from "@owed/core";
import { cookies, headers } from "next/headers";
import { cache } from "react";

/** The language for pages drawn on the server: the saved choice first, then what the browser asks for. */
export const pageLang = cache(async (): Promise<Lang> => {
  const wanted = (await cookies()).get("lang")?.value ?? (await headers()).get("accept-language") ?? "en";
  return wanted.startsWith("hi") ? "hi" : "en";
});
/** Picks the right half of a page's title and description. */
export const titled = (title: Text, description?: Text) => async () => {
  const l = await pageLang();
  return { title: title[l], ...(description ? { description: description[l] } : {}) };
};
