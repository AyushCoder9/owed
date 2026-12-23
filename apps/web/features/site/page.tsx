import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./chrome";

export function SitePage({ children, prose = false }: { children: ReactNode; prose?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className={prose ? "prose" : "site-main"}>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
