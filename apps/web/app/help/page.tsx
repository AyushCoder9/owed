import Link from "next/link";
import { Feedback } from "../../features/site/feedback";
import { SitePage } from "../../features/site/page";

export const metadata = { title: "Help" };
export default function Page() {
  return (
    <SitePage prose>
      <h1 className="wide h1">Help</h1>
      <h2>Start a case</h2>
      <p>
        Open Owed and add one thing: a photo, a PDF, an email, a chat export or a pasted message. You don't need an
        account. If nothing is to hand, pick what happened and answer the questions.
      </p>
      <h2>Export a WhatsApp chat</h2>
      <p>
        Open the chat, tap its name, then Export chat, then Without media. On Android you can share it straight to Owed
        once it's on your home screen. On iPhone, save the file and add it.
      </p>
      <h2>Fix a wrong fact</h2>
      <p>
        Tap the value under “The facts we used” and type the right one. The rule is checked again. The old value is kept
        in the case history.
      </p>
      <h2>When it says “I need one more thing”</h2>
      <p>
        The rule turns on that fact. If you don't know it, say so. We'll tell you what is missing rather than guess.
      </p>
      <h2>When we have no rule for your country</h2>
      <p>
        Law is covered for India, the EU and the US, for the cases on the <Link href="/rules">Rules page</Link>.
        Anywhere else, Owed can hold a company to what it promised you in writing.
      </p>
      <h2>Send your claim</h2>
      <p>
        Owed never sends anything for you. It opens your mail app, or gives you text for their form, or a script for the
        phone. Then tell Owed you sent it, and the dates start.
      </p>
      <h2>Get reminders</h2>
      <p>
        Turn on alerts in Settings, or copy the calendar address into your calendar app. On iPhone, add Owed to your
        home screen first.
      </p>
      <h2>Tell us what went wrong</h2>
      <Feedback />
    </SitePage>
  );
}
