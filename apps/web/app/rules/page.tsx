import { schema } from "@owed/db";
import { SitePage } from "../../features/site/page";
import { RulesList, type SourceState } from "../../features/site/rules-list";
import { app } from "../../lib/server/app";

export const metadata = {
  title: "Rules",
  description: "Every rule Owed uses, with its dates, exact quote and official source.",
};
export default async function Page() {
  const rows = await app()
    .then(({ db }) => db.select().from(schema.sourceChecks))
    .catch(() => []);
  const sources = Object.fromEntries(
    rows.map((r) => [r.source, { status: r.status, on: r.checkedAt.toISOString().slice(0, 10) }]),
  ) as SourceState;
  return (
    <SitePage>
      <RulesList sources={sources} />
    </SitePage>
  );
}
