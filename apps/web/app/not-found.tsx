import Link from "next/link";
import { SitePage } from "../features/site/page";

export default function NotFound() {
  return (
    <SitePage prose>
      <h1 className="wide h1">This one isn't on the belt</h1>
      <p>The page doesn't exist or has moved.</p>
      <p>
        <Link href="/">Go to the home page</Link> or <Link href="/app">open your cases</Link>.
      </p>
    </SitePage>
  );
}
