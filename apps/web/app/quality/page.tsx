import report from "../../../../evals/reports/latest.json";
import versus from "../../../../evals/reports/versus.json";
import { SitePage } from "../../features/site/page";
import { Quality } from "../../features/site/quality";
import { titled } from "../../lib/server/lang";

export const generateMetadata = titled(
  { en: "Quality", hi: "गुणवत्ता" },
  {
    en: "How often Owed gets it right, measured, with the mistakes included.",
    hi: "Owed कितनी बार सही होता है, नापा हुआ, ग़लतियों सहित।",
  },
);
export default function Page() {
  return (
    <SitePage prose>
      <Quality report={report} versus={versus} />
    </SitePage>
  );
}
