import { SitePage } from "../../features/site/page";

export const metadata = { title: "Changes" };
export default function Page() {
  return (
    <SitePage prose>
      <h1 className="wide h1">What changed</h1>
      <h2>23 December 2026</h2>
      <p>
        First working version. Eight kinds of case, dated rules for India, the EU and the US, reading on your device,
        letters in English and Hindi, a practice round, a reply checker, dates and reminders, and a subscription finder.
      </p>
      <h2>Rules that change soon</h2>
      <p>
        1 January 2027: new RBI limits on who pays for card and UPI fraud. 23 October 2027: the revised EU air passenger
        rules. Owed already holds both and will use them for events from those days.
      </p>
    </SitePage>
  );
}
