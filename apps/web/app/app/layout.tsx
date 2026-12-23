import type { ReactNode } from "react";
import { Shell } from "../../features/app/shell";
import { currentUser } from "../../lib/server/app";

export const metadata = { title: "Your cases", robots: { index: false } };
export default async function AppLayout({ children }: { children: ReactNode }) {
  return <Shell signedIn={(await currentUser()) !== null}>{children}</Shell>;
}
