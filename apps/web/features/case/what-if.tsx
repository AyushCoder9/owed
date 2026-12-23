"use client";
import { showValue } from "@owed/ai";
import {
  addDays,
  type Cond,
  daysBetween,
  decide,
  decidingFacts,
  type FactKey,
  type FactMap,
  fact,
  factDef,
  type ProofNode,
} from "@owed/core";
import { RULES } from "@owed/rules";
import { useMemo, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Amount } from "../../ui/amount";
import { Icon } from "../../ui/icons";
import { Button, Slider, Switch } from "../../ui/parts";
import { useCase } from "./store";

const RANGE = 21;
function limitsFor(key: FactKey, nodes: ProofNode[]): number[] {
  const out = new Set<number>();
  const walk = (c: Cond) => {
    if (c.op === "all" || c.op === "any") c.of.forEach(walk);
    else if (c.op === "not") walk(c.of);
    else if ((c.op === "atLeast" || c.op === "moreThan") && c.key === key) out.add(c.value);
  };
  for (const n of nodes) walk(n.cond);
  return [...out].sort((a, b) => a - b);
}

/** Change a fact and watch the answer change. It works on a copy, so the case is never touched. */
export function WhatIf() {
  const { case: c, today, onTried } = useCase();
  const { t, lang } = useLang();
  const [changes, setChanges] = useState<FactMap>({});
  const facts = useMemo(() => ({ ...c.facts, ...changes }), [c.facts, changes]);
  const d = useMemo(() => (c.type ? decide(RULES, c.type, facts, today) : null), [c.type, facts, today]);
  const keys = decidingFacts(c)
    .filter(
      (k) =>
        ["minutes", "day", "bool"].includes(factDef(k).kind) &&
        c.facts[k]?.value !== null &&
        !["promise.exists", "shop.online"].includes(k),
    )
    .sort((a, b) => Number(factDef(b).kind === "minutes") - Number(factDef(a).kind === "minutes"))
    .slice(0, 4);
  if (!d || keys.length === 0) return null;
  const change = (k: FactKey, v: number | string | boolean) => {
    setChanges((x) => ({ ...x, [k]: fact(v) }));
    onTried?.(5);
  };
  const total = d.total[0];
  const owed = d.verdict === "owed";

  return (
    <section className="whatif" aria-label={t(tx("What if", "अगर ऐसा होता"))}>
      <div className="stack">
        <h3 className="wide h3">{t(tx("What if it had been different?", "अगर बात कुछ और होती?"))}</h3>
        <p className="soft small">
          {t(
            tx(
              "Move a fact and the rule is checked again. Your case stays as it is.",
              "तथ्य बदलें और नियम फिर जाँचा जाएगा। आपका मामला वैसा ही रहेगा।",
            ),
          )}
        </p>
        {keys.map((k) => {
          const def = factDef(k),
            original = c.facts[k]!.value,
            now = facts[k]!.value;
          if (def.kind === "bool")
            return (
              <Switch key={k} isSelected={now === true} onChange={(v) => change(k, v)}>
                {t(def.label)}
              </Switch>
            );
          if (def.kind === "day") {
            const base = original as string;
            return (
              <Slider
                key={k}
                label={t(def.label)}
                min={-RANGE}
                max={RANGE}
                value={daysBetween(base, now as string)}
                show={(v) => showValue(k, addDays(base, v), lang)}
                onChange={(v) => change(k, addDays(base, v))}
              />
            );
          }
          // Mark only the limits of rules that can still matter here, not every number in the rule book.
          const relevant = (c.decision?.results ?? []).filter((r) => r.result === "yes");
          const limits = limitsFor(
            k,
            (relevant.length ? relevant : (c.decision?.results ?? []).slice(0, 1)).map((r) => r.proof),
          );
          return (
            <Slider
              key={k}
              label={t(def.label)}
              min={0}
              max={Math.max(360, (original as number) + 60)}
              step={5}
              value={now as number}
              show={(v) => showValue(k, v, lang)}
              limits={[...new Set(limits)].map((at) => ({ at, label: showValue(k, at, lang) }))}
              onChange={(v) => change(k, v)}
            />
          );
        })}
      </div>
      <div className={`whatif-answer ${owed ? "on" : ""}`} aria-live="polite" data-testid="whatif">
        <p>
          {owed
            ? t(tx("You would be owed", "आपका बनता"))
            : d.verdict === "need-info"
              ? t(tx("We would need more", "और जानकारी चाहिए"))
              : t(tx("Nothing would be owed", "कुछ नहीं बनता"))}
        </p>
        <p className="wide num big">
          {total && owed ? <Amount value={total} /> : <Icon name={owed ? "check" : "cross"} size={56} />}
        </p>
        {Object.keys(changes).length > 0 && (
          <Button size="small" onPress={() => setChanges({})}>
            {t(tx("Put it back", "पहले जैसा करें"))}
          </Button>
        )}
      </div>
    </section>
  );
}
