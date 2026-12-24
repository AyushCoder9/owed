"use client";
import type { ReplyLabel } from "@owed/ai";
import { type Action, type Case, canDo, formatMoney } from "@owed/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileTrigger } from "react-aria-components";
import { ApiError, api, errorText, localDay, type Saved, sendActions } from "../../lib/client/api";
import { dropOriginal } from "../../lib/client/originals";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Ask, Button } from "../../ui/parts";
import { CaseProvider, type CaseStore } from "../case/store";
import { Workbench } from "../case/workbench";
import { useAdd } from "./add";
import { useMe } from "./shell";

function AddMore({ c, act }: { c: Case; act: (a: Action[]) => Promise<boolean> }) {
  const { t } = useLang();
  const { addFile, ask, busy, error } = useAdd({ id: c.id, type: c.type, add: act });
  return (
    <>
      {ask}
      <FileTrigger
        acceptedFileTypes={["image/*", "application/pdf", "text/plain", ".eml", ".txt", "audio/*"]}
        onSelect={(l) => {
          const f = l?.[0];
          if (f) void addFile(f);
        }}
      >
        <Button size="small" icon="plus" isDisabled={busy !== null}>
          {busy ?? t(tx("Add a document", "दस्तावेज़ जोड़ें"))}
        </Button>
      </FileTrigger>
      {error && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {error}
        </p>
      )}
    </>
  );
}

type Invoice = { id?: string; status: string | null; link?: string | null };
function PayPal({ c, onPaid }: { c: Case; onPaid: () => void }) {
  const { t } = useLang();
  const [inv, setInv] = useState<Invoice | null>(null);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const check = useCallback(async () => {
    try {
      const r = await api<Invoice>(`cases/${c.id}/invoice`);
      setInv(r);
      if (r.status === "PAID") onPaid();
    } catch (e) {
      setNote(errorText(e));
    }
  }, [c.id, onPaid]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: look once when the case opens. After that the user asks.
  useEffect(() => {
    void check();
  }, [c.id]);
  const make = async () => {
    setNote(null);
    try {
      setInv(await api<Invoice>(`cases/${c.id}/invoice`, { body: { email } }));
    } catch (e) {
      setNote(errorText(e));
    }
  };
  return (
    <section className="sheet stack">
      <h2 className="wide h3">{t(tx("PayPal invoice (sandbox)", "PayPal इनवॉइस (सैंडबॉक्स)"))}</h2>
      {inv?.status ? (
        <div className="row">
          <b>{inv.status}</b>
          {inv.link && (
            <a href={inv.link} target="_blank" rel="noreferrer">
              {t(tx("Open the invoice", "इनवॉइस खोलें"))}
            </a>
          )}
          <Button size="small" onPress={() => void check()}>
            {t(tx("Check if it's paid", "भुगतान जाँचें"))}
          </Button>
        </div>
      ) : (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            void make();
          }}
        >
          <label className="sr" htmlFor="client">
            {t(tx("Client's email", "ग्राहक का ईमेल"))}
          </label>
          <input
            id="client"
            className="input"
            style={{ width: "17rem" }}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t(tx("Client's email", "ग्राहक का ईमेल"))}
          />
          <Button type="submit" kind="solid">
            {t(tx("Raise the invoice", "इनवॉइस बनाएँ"))} {c.decision?.total[0] && formatMoney(c.decision.total[0])}
          </Button>
        </form>
      )}
      <p className="small soft">
        {t(tx("Test money only. No real payment is taken.", "केवल परीक्षण राशि। असली भुगतान नहीं होता।"))}
      </p>
      {note && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {note}
        </p>
      )}
    </section>
  );
}

export function CaseScreen({ id }: { id: string }) {
  const { t } = useLang();
  const { me } = useMe();
  const router = useRouter();
  const scanning = useSearchParams().has("scan");
  const [c, setCase] = useState<Case | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [twin, setTwin] = useState<string | null>(null);
  const [scan, setScan] = useState(scanning);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const load = useCallback(
    () =>
      api<Saved>(`cases/${id}`)
        .then((r) => {
          setCase(r.case);
          setError(null);
        })
        .catch((e) => setError(errorText(e))),
    [id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!scan) return;
    const x = setTimeout(() => {
      setScan(false);
      history.replaceState(null, "", location.pathname);
    }, 2400);
    return () => clearTimeout(x);
  }, [scan]);

  const act = useCallback(
    (...actions: Action[]) => {
      // One at a time and in order, however fast someone taps.
      const run = queue.current.then(async () => {
        try {
          setCase((await sendActions(id, actions)).case);
          setError(null);
          setTwin(null);
          return true;
        } catch (e) {
          setError(errorText(e));
          if (e instanceof ApiError && e.problem.caseId) setTwin(e.problem.caseId);
          if (e instanceof ApiError && e.status === 409)
            void api<Saved>(`cases/${id}`)
              .then((r) => setCase(r.case))
              .catch(() => {});
          return false;
        }
      });
      queue.current = run;
      return run;
    },
    [id],
  );
  const canImprove = me.features.model || me.settings.hasModelKey;
  const store = useMemo<CaseStore | null>(
    () =>
      c && {
        case: c,
        today: localDay(),
        mode: "app",
        backedUp: me.settings.backup,
        act,
        busy: false,
        error: null,
        userName: me.guest ? undefined : me.name,
        addMore: <AddMore c={c} act={(a) => act(...a)} />,
        ...(canImprove
          ? {
              improve: async (_, text) =>
                (await api<{ text: string | null }>("improve", { body: { text } }).catch(() => ({ text: null }))).text,
              readReply: async (text: string) => {
                const { read } = await api<{ read: { label: ReplyLabel | "unclear"; quote: string } | null }>("label", {
                  body: { text: text.slice(0, 8000) },
                }).catch(() => ({ read: null }));
                return read && read.label !== "unclear" ? { label: read.label, quote: read.quote } : null;
              },
              reword: async (line: string, said: string) =>
                (await api<{ text: string | null }>("play", { body: { line, said } }).catch(() => ({ text: null })))
                  .text,
            }
          : {}),
      },
    [c, act, me, canImprove],
  );

  if (!store || !c)
    return error ? (
      <div className="note bad" role="alert">
        <Icon name="cross" />
        <span>{error}</span>
        <Link href="/app">{t(tx("Your cases", "आपके मामले"))}</Link>
      </div>
    ) : (
      <div className="skeleton" role="status">
        <span className="sr">{t(tx("Loading", "लोड हो रहा है"))}</span>
      </div>
    );
  const remove = async () => {
    try {
      await api(`cases/${id}`, { method: "DELETE" });
      for (const d of c.docs) await dropOriginal(d.id);
      router.push("/app");
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <div className="stack" style={{ "--gap": "1.25rem" } as React.CSSProperties}>
      <div className="row between">
        <Link className="btn quiet small" href="/app">
          <Icon name="back" size={18} />
          {t(tx("All cases", "सभी मामले"))}
        </Link>
        <div className="row" style={{ "--gap": ".25rem" } as React.CSSProperties}>
          {canDo(c, "reopen") ? (
            <Button kind="quiet" size="small" onPress={() => void act({ type: "reopen" })}>
              {t(tx("Open it again", "फिर खोलें"))}
            </Button>
          ) : (
            <Button kind="quiet" size="small" onPress={() => void act({ type: "close" })}>
              {t(tx("Close the case", "मामला बंद करें"))}
            </Button>
          )}
          <Ask
            title={t(tx("Delete this case?", "यह मामला हटाएँ?"))}
            trigger={
              <Button kind="quiet" size="small" icon="trash">
                {t(tx("Delete", "हटाएँ"))}
              </Button>
            }
          >
            {(close) => (
              <>
                <p>
                  {t(
                    tx(
                      "Its documents, letter and dates go too. This can't be undone.",
                      "इसके दस्तावेज़, पत्र और तारीख़ें भी जाएँगी। यह वापस नहीं होगा।",
                    ),
                  )}
                </p>
                <div className="row">
                  <Button
                    kind="solid"
                    onPress={() => {
                      close();
                      void remove();
                    }}
                  >
                    {t(tx("Delete the case", "मामला हटाएँ"))}
                  </Button>
                  <Button onPress={close}>{t(tx("Keep it", "रहने दें"))}</Button>
                </div>
              </>
            )}
          </Ask>
        </div>
      </div>
      {error && (
        <div className="note bad" role="alert">
          <Icon name="cross" />
          <span>
            {error} {twin && <Link href={`/app/case/${twin}`}>{t(tx("Open that case", "वह मामला खोलें"))}</Link>}
          </span>
        </div>
      )}
      <CaseProvider store={store}>
        <Workbench scanning={scan} />
      </CaseProvider>
      {c.type === "invoice" && me.features.paypal && c.decision?.verdict === "owed" && <PayPal c={c} onPaid={load} />}
    </div>
  );
}
