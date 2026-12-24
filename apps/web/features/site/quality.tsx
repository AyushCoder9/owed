"use client";
import { LABELS, type ReplyLabel, STYLES } from "@owed/ai";
import { formatDay } from "@owed/core";
import type report from "../../../../evals/reports/latest.json";
import { tx, useLang } from "../../lib/i18n";

const pct = (n: number) => `${Math.round(n * 100)}%`;
export type Versus = {
  model: string;
  cases: number;
  nothingOwed: number;
  rows: Record<"alone" | "search" | "owed", { right: number; falseClaims: number }>;
};

export function Quality({ report: r, versus }: { report: typeof report; versus: Versus | null }) {
  const { t, lang } = useLang();
  const { partA: a, partB: b, partC: c, partD: d } = r;
  const of = (n: number, all: number) => (lang === "hi" ? `${all} में से ${n}` : `${n} of ${all}`);
  const labels = Object.entries(b.held.labels) as [ReplyLabel, { recall: number; precision: number }][];
  const said = (l: string) => (l === "unclear" ? t(tx("Not sure", "पक्का नहीं")) : t(LABELS[l as ReplyLabel]));
  const answered = b.held.replies - b.held.unsure;
  const deciding: [string, string][] = [
    [t(tx("Claimed money when nothing was owed", "कुछ न बनने पर भी पैसा माँगा")), of(a.falseClaims, a.nothingOwed)],
    [t(tx("Found the claim when there was one", "दावा बनता था और मिला")), of(a.found, a.valid)],
    [t(tx("Amount exactly right", "राशि बिल्कुल सही")), of(a.exactAmounts, a.amounts)],
    [t(tx("Asked for the fact that decides it", "फ़ैसला करने वाला तथ्य पूछा")), of(a.askedRight, a.asks)],
    [
      t(tx("Knew the kind of case from the document alone", "केवल दस्तावेज़ से मामले का प्रकार पहचाना")),
      of(a.typeRight, a.cases),
    ],
  ];
  return (
    <>
      <h1 className="wide h1">{t(tx("How often Owed gets it right", "Owed कितनी बार सही होता है"))}</h1>
      <p className="lead">
        {lang === "hi"
          ? `हर बदलाव पर हम इसे ${a.cases} बनाए हुए मामलों और ${b.known.replies + b.held.replies} कंपनी जवाबों पर जाँचते हैं। पिछली जाँच ${formatDay(r.on, "hi-IN")}।`
          : `We test it on ${a.cases} made-up cases and ${b.known.replies + b.held.replies} company replies on every change. Last run ${formatDay(r.on)}.`}
      </p>
      <h2>{t(tx("Deciding what is owed", "क्या बनता है, यह तय करना"))}</h2>
      <table className="table">
        <thead>
          <tr>
            <th>{t(tx("Check", "जाँच"))}</th>
            <th>{t(tx("Result", "नतीजा"))}</th>
          </tr>
        </thead>
        <tbody>
          {deciding.map(([name, result]) => (
            <tr key={name}>
              <td>{name}</td>
              <td className="num">
                <b>{result}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {versus && (
        <>
          <h2>{t(tx("Against a chatbot", "चैटबॉट से तुलना"))}</h2>
          <p>
            {lang === "hi"
              ? `हमने ${versus.model} मॉडल को वही ${versus.cases} मामले और वही तथ्य दिए, पहले अकेले, फिर हमारे आधिकारिक पाठ की खोज के साथ।`
              : `We gave ${versus.model} the same ${versus.cases} cases with the same facts, first alone and then with our search of the official texts.`}
          </p>
          <table className="table">
            <thead>
              <tr>
                <th>{t(tx("Who answered", "किसने जवाब दिया"))}</th>
                <th>{t(tx("Right answer and amount", "सही जवाब और राशि"))}</th>
                <th>{t(tx("Claimed when nothing was owed", "कुछ न बनने पर माँगा"))}</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["alone", tx("The model alone", "अकेला मॉडल")],
                  ["search", tx("The model with search", "खोज के साथ मॉडल")],
                  ["owed", tx("Owed", "Owed")],
                ] as const
              ).map(([k, name]) => (
                <tr key={k}>
                  <td>{t(name)}</td>
                  <td className="num">
                    <b>{of(versus.rows[k].right, versus.cases)}</b>
                  </td>
                  <td className="num">
                    <b>{of(versus.rows[k].falseClaims, versus.nothingOwed)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h2>{t(tx("Reading company replies", "कंपनी के जवाब पढ़ना"))}</h2>
      <p>
        {lang === "hi"
          ? `${b.held.replies} ऐसे जवाबों पर जो सिस्टम ने पहले नहीं देखे थे: ${b.held.right} सही, ${answered - b.held.right} ग़लत, और ${b.held.unsure} में उसने कहा कि पक्का नहीं। केवल सटीक नियमों से ${b.heldRulesOnly.right} सही होते।`
          : `On ${b.held.replies} replies the system had never seen, it got ${b.held.right} right and ${answered - b.held.right} wrong, and said it wasn't sure of ${b.held.unsure}. Exact rules alone get ${b.heldRulesOnly.right} right.`}
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>{t(tx("Kind of reply", "जवाब का प्रकार"))}</th>
            <th>{t(tx("Caught", "पकड़ा"))}</th>
            <th>{t(tx("Right when flagged", "बताने पर सही"))}</th>
          </tr>
        </thead>
        <tbody>
          {labels.map(([l, x]) => (
            <tr key={l}>
              <td>{t(LABELS[l])}</td>
              <td className="num">
                <b>{pct(x.recall)}</b>
              </td>
              <td className="num">
                <b>{pct(x.precision)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{t(tx("Reading messages in your own words", "आपके अपने शब्दों में लिखे संदेश पढ़ना"))}</h2>
      <p>
        {lang === "hi"
          ? `${d.messages} छोटे संदेशों में से, अंग्रेज़ी, हिन्दी और हिंग्लिश में, इसने ${d.right} का प्रकार सही पहचाना और ${d.wrong} का ग़लत। बाक़ी में वह आपसे पूछता है।`
          : `From ${d.messages} short messages in English, Hindi and Hinglish, it named the kind of case correctly in ${d.right} and wrongly in ${d.wrong}. For the rest it asks you.`}
      </p>
      <h2>{t(tx("What it got wrong", "क्या ग़लत हुआ"))}</h2>
      <details>
        <summary>
          {lang === "hi"
            ? `${r.missed.length} जवाब जो ग़लत या अनिश्चित रहे`
            : `${r.missed.length} replies it missed or wasn't sure of`}
        </summary>
        <ul className="links">
          {r.missed.map((m) => (
            <li key={m.text}>
              <span lang="en">“{m.text}”</span>{" "}
              {lang === "hi"
                ? `हमने कहा: ${said(m.got)}। सही: ${said(m.label)}।`
                : `We said: ${said(m.got)}. It should be: ${said(m.label)}.`}
            </li>
          ))}
        </ul>
      </details>
      <h2>{t(tx("Writing", "लिखना"))}</h2>
      <p>
        {lang === "hi"
          ? `अंग्रेज़ी और हिन्दी में ${c.letters} पत्र, और ${Object.keys(STYLES).length} तरह की कंपनियों के साथ ${c.rounds} अभ्यास। झूठे कथन या बदले हुए उद्धरण मिले: `
          : `${c.letters} letters in English and Hindi, and ${c.rounds} practice rounds against ${Object.keys(STYLES).length} kinds of company. Untrue statements or altered quotes found: `}
        <b className="num">{c.untrue + c.badLetters}</b>.
      </p>
      <h2>{t(tx("How far to trust this", "इस पर कितना भरोसा करें"))}</h2>
      <ul>
        <li>
          {t(
            tx(
              "The cases are invented and tidy. Real documents are messier, so expect more questions and more facts to correct.",
              "मामले बनाए हुए और साफ़-सुथरे हैं। असली दस्तावेज़ उलझे होते हैं, इसलिए ज़्यादा सवाल और सुधार की उम्मीद रखें।",
            ),
          )}
        </li>
        <li>
          {t(
            tx(
              "One person wrote the cases, the replies and the checker. An outside set would be a harder test, and we don't have one yet.",
              "मामले, जवाब और जाँचने वाला एक ही व्यक्ति ने लिखे। बाहर का सेट कठिन परीक्षा होगा, और वह अभी हमारे पास नहीं है।",
            ),
          )}
        </li>
        <li>
          {t(
            tx(
              "It covers the rules on our Rules page and no others.",
              "यह केवल हमारे नियम पेज के नियमों के लिए है, और किसी के लिए नहीं।",
            ),
          )}
        </li>
      </ul>
    </>
  );
}
