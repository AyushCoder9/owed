"use client";
import { type Airport, digitsOf, type FactKey, factDef, isDay, type Money, parseMoney, type Value } from "@owed/core";
import { useId, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { AirportField, Button, Choices } from "../../ui/parts";
import { useCase } from "./store";

const CURRENCIES = ["INR", "EUR", "USD", "GBP"];

/** One question, with the control that suits its kind of answer. */
export function FactInput({
  factKey,
  initial,
  onAnswer,
  allowUnknown = true,
}: {
  factKey: FactKey;
  initial?: Value | null;
  onAnswer: (v: Value | null) => void;
  allowUnknown?: boolean;
}) {
  const { t, lang } = useLang();
  const { case: c } = useCase();
  const def = factDef(factKey);
  const id = useId();
  const money = initial && typeof initial === "object" && "minor" in initial ? (initial as Money) : null;
  const guess =
    Object.values(c.facts)
      .map((f) => (f?.value && typeof f.value === "object" && "currency" in f.value ? f.value.currency : null))
      .find(Boolean) ??
    ({ IN: "INR", EU: "EUR", US: "USD" } as Record<string, string>)[String(c.facts.place?.value)] ??
    "INR";
  const [text, setText] = useState(
    money ? String(money.minor / 10 ** digitsOf(money.currency)) : typeof initial === "string" ? initial : "",
  );
  const [currency, setCurrency] = useState(money?.currency ?? guess);
  const [hours, setHours] = useState(typeof initial === "number" ? String(Math.floor(initial / 60)) : "");
  const [mins, setMins] = useState(typeof initial === "number" ? String(initial % 60) : "");

  const skip = allowUnknown && (
    <Button kind="quiet" onPress={() => onAnswer(null)}>
      {t(tx("I don't know", "मुझे नहीं पता"))}
    </Button>
  );
  if (def.kind === "bool" || def.kind === "choice") {
    const options =
      def.kind === "choice"
        ? Object.entries(def.options).map(([k, v]) => ({ id: k, label: v[lang] }))
        : [
            { id: "yes", label: t(tx("Yes", "हाँ")) },
            { id: "no", label: t(tx("No", "नहीं")) },
          ];
    return (
      <div className="row">
        <Choices
          label={t(def.ask)}
          options={options}
          value={typeof initial === "boolean" ? (initial ? "yes" : "no") : (initial as string | undefined)}
          onChange={(k) => onAnswer(def.kind === "bool" ? k === "yes" : k)}
        />
        {skip}
      </div>
    );
  }
  if (def.kind === "airport")
    return (
      <div className="row" style={{ alignItems: "end" }}>
        <div style={{ flex: "1 1 16rem" }}>
          <AirportField label={t(def.label)} value={initial as Airport | null} onChange={onAnswer} />
        </div>
        {skip}
      </div>
    );

  const whole = (s: string) => (/^\d{1,4}$/.test(s) ? Number(s) : 0);
  const value: Value | null =
    def.kind === "money"
      ? text.trim()
        ? parseMoney(text.replace(/[^\d.,]/g, ""), currency)
        : null
      : def.kind === "day"
        ? isDay(text)
          ? text
          : null
        : def.kind === "minutes"
          ? hours || mins
            ? whole(hours) * 60 + whole(mins)
            : null
          : text.trim() || null;
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        if (value !== null) onAnswer(value);
      }}
    >
      <label className="sr" htmlFor={id}>
        {t(def.ask)}
      </label>
      {def.kind === "money" && (
        <>
          <select
            className="input"
            style={{ width: "5.5rem" }}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label={t(tx("Currency", "मुद्रा"))}
          >
            {CURRENCIES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <input
            id={id}
            className="input num"
            style={{ width: "9rem" }}
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="0"
          />
        </>
      )}
      {def.kind === "day" && (
        <input
          id={id}
          className="input num"
          style={{ width: "11.5rem" }}
          type="date"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      {def.kind === "minutes" && (
        <>
          <input
            id={id}
            className="input num"
            style={{ width: "5rem" }}
            inputMode="numeric"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            aria-label={t(tx("Hours", "घंटे"))}
            placeholder="0"
          />{" "}
          {t(tx("hours", "घंटे"))}
          <input
            className="input num"
            style={{ width: "5rem" }}
            inputMode="numeric"
            value={mins}
            onChange={(e) => setMins(e.target.value)}
            aria-label={t(tx("Minutes", "मिनट"))}
            placeholder="0"
          />{" "}
          {t(tx("minutes", "मिनट"))}
        </>
      )}
      {def.kind === "text" && (
        <textarea
          id={id}
          className="input"
          style={{ flex: "1 1 18rem", minHeight: "2.75rem" }}
          rows={1}
          maxLength={600}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <Button type="submit" kind="solid" isDisabled={value === null}>
        {t(tx("Save", "सहेजें"))}
      </Button>
      {skip}
    </form>
  );
}
