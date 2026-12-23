import { SitePage } from "../../features/site/page";

export const metadata = { title: "Privacy" };
export default function Page() {
  return (
    <SitePage prose>
      <h1 className="wide h1">Privacy</h1>
      <p className="lead">
        Your files stay on your device. We keep the least we can, and you can erase it at any time.
      </p>
      <h2>What stays with you</h2>
      <p>
        Photos, PDFs and statements are read inside your browser. The files are kept in that browser only. If you clear
        it or change device, the pictures are gone, but the case still works.
      </p>
      <h2>What we save</h2>
      <p>
        The text of your documents, the facts, your letters and replies, and your dates. Before saving, card, account,
        ID, phone and email details in documents are masked. This is automatic and can miss things, so check before
        adding something sensitive. What you type into a letter or reply is saved as you wrote it.
      </p>
      <p>
        Cases are encrypted with a key that belongs to your account. A few things are not encrypted, because the service
        needs them: the kind of case, its stage and its next date.
      </p>
      <h2>Who else handles it</h2>
      <ul>
        <li>Vercel runs the site. Neon stores the encrypted database, in Singapore.</li>
        <li>Upstash wakes us when a reminder is due. It gets a time and nothing about you.</li>
        <li>Your browser's maker delivers alerts. They never name a company or an amount.</li>
        <li>
          If you add your own Groq key, or use writing help or voice notes, that text or recording goes to the model
          provider, with the same details masked in documents.
        </li>
      </ul>
      <p>
        We don't sell data, show ads or use tracking cookies. The cookies we set keep you signed in and remember your
        language and theme.
      </p>
      <h2>Shared results</h2>
      <p>
        Off unless you turn it on. We then keep the company, the kind of case, whether they paid and how many days it
        took, with a one-way code in place of your name. A group is shown only once 20 people are in it. These rows
        can't be linked back to you, so they stay if you delete your account.
      </p>
      <h2>Take it or erase it</h2>
      <p>
        Settings has both. Erasing removes your account and every case at once. Provider backups expire on their own
        schedule. Guest cases are erased after 90 days without a visit.
      </p>
    </SitePage>
  );
}
