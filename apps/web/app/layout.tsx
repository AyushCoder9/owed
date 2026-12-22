import { Anek_Latin } from "next/font/google";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const anek = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anek" });

export const metadata: Metadata = {
  title: "Owed",
  description: "Companies have AI answering you. Owed is the AI on your side.",
};
export const viewport: Viewport = { themeColor: "#FFCB05" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
