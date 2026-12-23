import { LABELS, type ReplyLabel, STYLES } from "@owed/ai";
import { formatDay } from "@owed/core";
import report from "../../../../evals/reports/latest.json";
import { SitePage } from "../../features/site/page";

export const metadata = {
  title: "Quality",
  description: "How often Owed gets it right, measured, with the mistakes included.",
};
const pct = (n: number) => `${Math.round(n * 100)}%`;
const { partA: a, partB: b, partC: c } = report;
const labels = b.held.labels as Record<ReplyLabel, { recall: number; precision: number }>;

export default function Page() {
  return (
    <SitePage prose>
      <h1 className="wide h1">How often Owed gets it right</h1>
      <p className="lead">
        We test it on {a.cases} made-up cases and {b.tuning.replies + b.held.replies} company replies on every change.
        Last run {formatDay(report.on)}.
      </p>
      <h2>Deciding what is owed</h2>
      <table className="table">
        <thead>
          <tr>
            <th>Check</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Claimed money when nothing was owed</td>
            <td className="num">
              <b>
                {a.falseClaims} of {a.nothingOwed}
              </b>
            </td>
          </tr>
          <tr>
            <td>Found the claim when there was one</td>
            <td className="num">
              <b>
                {a.found} of {a.valid}
              </b>
            </td>
          </tr>
          <tr>
            <td>Amount exactly right</td>
            <td className="num">
              <b>
                {a.exactAmounts} of {a.amounts}
              </b>
            </td>
          </tr>
          <tr>
            <td>Asked for the fact that decides it</td>
            <td className="num">
              <b>
                {a.askedRight} of {a.asks}
              </b>
            </td>
          </tr>
          <tr>
            <td>Knew the kind of case from the document alone</td>
            <td className="num">
              <b>
                {a.typeRight} of {a.cases}
              </b>
            </td>
          </tr>
        </tbody>
      </table>
      <h2>Reading company replies</h2>
      <p>
        Scored on {b.held.replies} replies kept apart from the ones we tuned on. {b.held.right} were labelled correctly.
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>Kind of reply</th>
            <th>Caught</th>
            <th>Right when flagged</th>
          </tr>
        </thead>
        <tbody>
          {(Object.keys(labels) as ReplyLabel[]).map((l) => (
            <tr key={l}>
              <td>{LABELS[l].en}</td>
              <td className="num">
                <b>{pct(labels[l].recall)}</b>
              </td>
              <td className="num">
                <b>{pct(labels[l].precision)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>What it got wrong</h2>
      {report.missed.length ? (
        <ul>
          {report.missed.map((m) => (
            <li key={m.text}>
              “{m.text}” We said “{m.got === "unclear" ? "Unclear" : LABELS[m.got as ReplyLabel].en}”. It should be “
              {LABELS[m.label as ReplyLabel].en}”.
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing in this run.</p>
      )}
      <h2>Writing</h2>
      <p>
        {c.letters} letters in English and Hindi, and {c.rounds} practice rounds against {Object.keys(STYLES).length}{" "}
        kinds of company. Untrue statements or altered quotes found: <b className="num">{c.untrue + c.badLetters}</b>.
      </p>
      <h2>How far to trust this</h2>
      <ul>
        <li>
          The cases are invented and tidy. Real documents are messier, so expect more questions and more facts to
          correct.
        </li>
        <li>
          One person wrote the cases, the replies and the checker. An outside set would be a harder test, and we don't
          have one yet.
        </li>
        <li>We have not yet compared Owed with a general chatbot on the same cases.</li>
        <li>It covers the rules on our Rules page and no others.</li>
      </ul>
    </SitePage>
  );
}
