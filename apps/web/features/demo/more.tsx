"use client";
import { CASE_TYPES, type Case, eur, formatMoney } from "@owed/core";
import { SAMPLE_OUTCOMES, STATEMENT } from "@owed/samples";
import { useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button } from "../../ui/parts";
import { OutcomeTable } from "../case/outcomes";
import { Subscriptions } from "../case/subscriptions";

const STAGES = [
  tx("Draft", "ड्राफ़्ट"),
  tx("Sent to client", "ग्राहक को भेजा"),
  tx("Client paid", "ग्राहक ने भुगतान किया"),
  tx("Matched to your case", "आपके मामले से मिलाया"),
];

export default function More({
  case: c,
  onTried,
  onReset,
}: {
  case: Case;
  onTried: (n: number) => void;
  onReset: () => void;
}) {
  const { t } = useLang();
  const [stage, setStage] = useState(0);
  const [deleted, setDeleted] = useState(false);
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "owed-demo-case.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onTried(16);
  };
  return (
    <div className="more">
      <h2 className="wide h2">{t(tx("The rest of the kit", "बाकी सुविधाएँ"))}</h2>
      <Tabs
        className="tabs"
        onSelectionChange={(k) => {
          if (k === "subs") onTried(14);
          if (k === "works") onTried(15);
          if (k === "pay") onTried(13);
        }}
      >
        <TabList className="tablist" aria-label={t(tx("More features", "और सुविधाएँ"))}>
          <Tab className="tab" id="subs">
            <Icon name="repeat" size={18} />
            {t(tx("Subscriptions", "सब्सक्रिप्शन"))}
          </Tab>
          <Tab className="tab" id="pay">
            <Icon name="invoice" size={18} />
            {t(tx("Unpaid work", "बकाया काम"))}
          </Tab>
          <Tab className="tab" id="works">
            <Icon name="flag" size={18} />
            {t(tx("What works", "क्या काम करता है"))}
          </Tab>
          <Tab className="tab" id="data">
            <Icon name="lock" size={18} />
            {t(tx("Your data", "आपका डेटा"))}
          </Tab>
        </TabList>
        <TabPanel className="tabpanel" id="subs">
          <Subscriptions text={STATEMENT} today="2026-12-01" />
        </TabPanel>
        <TabPanel className="tabpanel" id="pay">
          <div className="stack">
            <h3 className="wide h3">{t(tx("Get paid through PayPal", "PayPal से भुगतान लें"))}</h3>
            <p className="soft">
              {t(
                tx(
                  "In the app, Owed raises a PayPal sandbox invoice and closes the case when it is paid. This is a walk-through with pretend money.",
                  "ऐप में Owed एक PayPal सैंडबॉक्स इनवॉइस बनाता है और भुगतान पर मामला बंद करता है। यह नक़ली पैसे का नमूना है।",
                ),
              )}
            </p>
            <ol className="stages">
              {STAGES.map((s, i) => (
                <li key={s.en} data-done={i <= stage}>
                  <Icon name={i <= stage ? "check" : "clock"} size={18} />
                  {t(s)}
                </li>
              ))}
            </ol>
            <div className="row">
              <b className="num">{formatMoney(eur(1840))}</b>
              <Button
                kind="solid"
                size="small"
                onPress={() => {
                  setStage((stage + 1) % STAGES.length);
                  onTried(13);
                }}
              >
                {stage === STAGES.length - 1 ? t(tx("Run it again", "फिर चलाएँ")) : t(tx("Next step", "अगला कदम"))}
              </Button>
            </div>
          </div>
        </TabPanel>
        <TabPanel className="tabpanel" id="works">
          <OutcomeTable rows={SAMPLE_OUTCOMES.map((o) => ({ ...o, label: t(CASE_TYPES[o.type]) }))} sample />
        </TabPanel>
        <TabPanel className="tabpanel" id="data">
          <div className="stack">
            <h3 className="wide h3">{t(tx("Take it all, or wipe it all", "सब ले जाएँ, या सब मिटाएँ"))}</h3>
            <p className="soft">
              {t(
                tx(
                  "This demo keeps nothing. Close the page and it's gone. In the app these two buttons do the same for your real cases.",
                  "यह डेमो कुछ नहीं रखता। पेज बंद करें और सब ख़त्म। ऐप में ये बटन असली मामलों पर यही करते हैं।",
                ),
              )}
            </p>
            <div className="row">
              <Button icon="download" onPress={save}>
                {t(tx("Export this case", "यह मामला निर्यात करें"))}
              </Button>
              <Button
                icon="trash"
                onPress={() => {
                  onReset();
                  setDeleted(true);
                  onTried(16);
                }}
              >
                {t(tx("Delete it", "इसे हटाएँ"))}
              </Button>
            </div>
            {deleted && (
              <p className="note good" role="status">
                <Icon name="check" />
                {t(
                  tx(
                    "Deleted. We put a fresh sample back so you can keep going.",
                    "हटाया गया। हमने नया नमूना रख दिया है।",
                  ),
                )}
              </p>
            )}
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
