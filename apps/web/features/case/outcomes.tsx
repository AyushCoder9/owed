"use client";
import { tx, useLang } from "../../lib/i18n";

export const MIN_PEOPLE = 20;
export type Outcome = { company: string; label: string; people: number; paid: number; days: number };
export function OutcomeTable({ rows, sample = false }: { rows: Outcome[]; sample?: boolean }) {
  const { t, lang } = useLang();
  const shown = rows.filter((r) => r.people >= MIN_PEOPLE).sort((a, b) => b.paid / b.people - a.paid / a.people);
  const hidden = rows.length - shown.length;
  return (
    <div className="stack">
      <h3 className="wide h3">{t(tx("Who pays, and how fast", "कौन भुगतान करता है, और कितनी जल्दी"))}</h3>
      {sample && (
        <p className="soft small">
          {t(tx("Invented numbers, to show how it works.", "काल्पनिक आँकड़े, केवल दिखाने के लिए।"))}
        </p>
      )}
      {shown.length > 0 ? (
        <table className="table">
          <thead>
            <tr>
              <th>{t(tx("Company", "कंपनी"))}</th>
              <th>{t(tx("Paid", "भुगतान"))}</th>
              <th>{t(tx("Typical wait", "औसत इंतज़ार"))}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const share = Math.round((r.paid / r.people) * 100);
              return (
                <tr key={r.company + r.label}>
                  <td>
                    <b>{r.company}</b>
                    <span className="small soft">{r.label}</span>
                  </td>
                  <td>
                    <span className="bar" style={{ "--v": `${share}%` } as React.CSSProperties}>
                      <span className="num">
                        {lang === "hi" ? `${r.people} में से ${r.paid}` : `${r.paid} of ${r.people}`}
                      </span>
                    </span>
                  </td>
                  <td className="num">
                    {r.days} {t(tx("days", "दिन"))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}
      <p className="small soft">
        {hidden > 0 &&
          (lang === "hi" ? `${hidden} समूह छिपे हैं। ` : `${hidden} ${hidden === 1 ? "group is" : "groups are"} hidden. `)}
        {t(
          tx(
            "We show a group only once 20 people have shared a result, so nobody can be picked out.",
            "कोई समूह तभी दिखता है जब 20 लोग नतीजा साझा करें, ताकि किसी की पहचान न हो।",
          ),
        )}
      </p>
    </div>
  );
}
