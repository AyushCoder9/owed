"use client";
import {
  findSubscriptions,
  formatDay,
  formatMoney,
  perYear,
  readStatement,
  type Subscription,
  totals,
} from "@owed/core";
import { useMemo } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Ask, Button, CopyButton } from "../../ui/parts";

const EVERY = {
  week: tx("a week", "हर हफ़्ते"),
  month: tx("a month", "हर महीने"),
  quarter: tx("a quarter", "हर तिमाही"),
  year: tx("a year", "हर साल"),
};
const cancelText = (s: Subscription) =>
  `Hello ${s.name},\n\nPlease cancel my subscription (${formatMoney(s.amount)} ${EVERY[s.every].en}) with effect from today, and do not take the payment due around ${formatDay(s.next)}.\n\nPlease confirm the cancellation and the end date in writing. I withdraw my permission for any further payments.\n\nThank you,\n[Your name]`;

export function Subscriptions({ text, today }: { text: string; today: string }) {
  const { t, lang } = useLang();
  const subs = useMemo(() => findSubscriptions(readStatement(text)), [text]);
  const locale = lang === "hi" ? "hi-IN" : "en-GB";
  if (subs.length === 0)
    return (
      <p className="soft">
        {t(
          tx(
            "We found no repeating payments. Add a statement that covers at least two months.",
            "कोई दोहराया भुगतान नहीं मिला। कम से कम दो महीने का स्टेटमेंट जोड़ें।",
          ),
        )}
      </p>
    );
  const yearly = totals(subs.map(perYear));
  return (
    <div className="stack" data-testid="subscriptions">
      <h3 className="wide h3 num">
        {yearly.map((m) => formatMoney(m)).join(" + ")} {t(tx("a year on repeat payments", "हर साल दोहराए भुगतानों पर"))}
      </h3>
      <table className="table">
        <thead>
          <tr>
            <th>{t(tx("Name", "नाम"))}</th>
            <th>{t(tx("Amount", "राशि"))}</th>
            <th>{t(tx("Next payment", "अगला भुगतान"))}</th>
            <th>
              <span className="sr">{t(tx("Cancel", "रद्द करें"))}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {subs.map((s) => (
            <tr key={s.name}>
              <td>
                <b>{s.name}</b>
                {s.roseFrom && (
                  <span className="small rose">
                    <Icon name="arrow" size={14} style={{ rotate: "-45deg" }} />
                    {t(tx("Went up from", "पहले था"))} {formatMoney(s.roseFrom)}
                  </span>
                )}
              </td>
              <td className="num">
                {formatMoney(s.amount)} {t(EVERY[s.every])}
              </td>
              <td className="num">
                {formatDay(s.next, locale)}
                {s.next < today && <span className="small soft"> ({t(tx("may have gone out", "शायद कट चुका"))})</span>}
              </td>
              <td>
                <Ask
                  title={t(tx("Cancel it", "इसे रद्द करें"))}
                  trigger={<Button size="small">{t(tx("Cancel it", "रद्द करें"))}</Button>}
                >
                  {() => (
                    <>
                      <div className="their-words" lang="en">
                        {cancelText(s)}
                      </div>
                      <p className="small soft">
                        {t(
                          tx(
                            "Send this to the company. If it is an autopay, also stop it in your bank or UPI app.",
                            "यह कंपनी को भेजें। ऑटोपे हो तो बैंक या UPI ऐप में भी रोकें।",
                          ),
                        )}
                      </p>
                      <CopyButton text={cancelText(s)} />
                    </>
                  )}
                </Ask>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
