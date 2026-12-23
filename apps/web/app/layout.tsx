import type { Lang } from "@owed/core";
import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Latin, B612_Mono } from "next/font/google";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";
import { LangProvider } from "../lib/i18n";
import { RegisterWorker } from "../ui/worker";
import "./globals.css";
import "./screens.css";

const latin = Anek_Latin({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-anek" });
const deva = Anek_Devanagari({ subsets: ["devanagari"], axes: ["wdth"], variable: "--font-deva", preload: false });
const code = B612_Mono({ subsets: ["latin"], weight: "400", variable: "--font-code", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL("https://owed-eta.vercel.app"),
  title: { default: "Owed: get back what companies owe you", template: "%s | Owed" },
  description:
    "Add a receipt, an email or a photo. Owed works out whether a company owes you money, shows the rule that says so, and helps you get it back.",
  applicationName: "Owed",
  openGraph: { title: "What's yours comes back around.", siteName: "Owed", type: "website" },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFCB05" },
    { media: "(prefers-color-scheme: dark)", color: "#101316" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const wanted = jar.get("lang")?.value ?? (await headers()).get("accept-language") ?? "en";
  const lang: Lang = wanted.startsWith("hi") ? "hi" : "en";
  const theme = jar.get("theme")?.value;
  return (
    <html
      lang={lang}
      data-theme={theme === "dark" || theme === "light" ? theme : undefined}
      className={`${latin.variable} ${deva.variable} ${code.variable}`}
    >
      <body>
        <LangProvider initial={lang}>{children}</LangProvider>
        <RegisterWorker />
      </body>
    </html>
  );
}
