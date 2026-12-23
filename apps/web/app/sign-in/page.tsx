import { SignIn } from "../../features/app/sign-in";
import { SiteHeader } from "../../features/site/chrome";
import { features } from "../../lib/server/features";

export const metadata = { title: "Sign in" };
export default function Page() {
  return (
    <>
      <SiteHeader />
      <main>
        <SignIn google={features().google} />
      </main>
    </>
  );
}
