import { SitePage } from "../../features/site/page";

export const metadata = { title: "Terms" };
export default function Page() {
  return (
    <SitePage prose>
      <h1 className="wide h1">Terms</h1>
      <h2>What Owed is</h2>
      <p>
        Owed compares the facts you give it with rules we have checked, and helps you write and track a claim. It is
        information, not legal advice, and we are not a law firm. For a large sum, a court deadline or anything you are
        unsure of, ask a qualified adviser.
      </p>
      <h2>What we can't promise</h2>
      <p>
        Rules change and our reading of one could be wrong. Every answer links to the official text so you can check it.
        We don't promise that a company will pay.
      </p>
      <h2>Your side</h2>
      <p>
        Give true facts. Don't change evidence, claim twice for one event, or use Owed to threaten anyone. You decide
        what to send, and you send it.
      </p>
      <h2>Money</h2>
      <p>
        Owed is free, takes no share of what you get back and never holds your money. We never ask for a card number, a
        PIN or a one-time code. The PayPal feature uses PayPal's test system, so no real money moves.
      </p>
      <h2>The service</h2>
      <p>
        This is an early version on free hosting. It may be slow or briefly unavailable. Keep your own copy of anything
        important. You can export it from Settings.
      </p>
    </SitePage>
  );
}
