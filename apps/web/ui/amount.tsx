"use client";
import NumberFlow from "@number-flow/react";
import { digitsOf, formatMoney, type Money } from "@owed/core";

/** Digits roll for the eye. Screen readers get the plain amount, because the rolling parts read as noise. */
export function Amount({ value }: { value: Money }) {
  const digits = digitsOf(value.currency),
    cents = value.minor % 10 ** digits !== 0;
  return (
    <>
      <span aria-hidden="true">
        <NumberFlow
          className="num"
          value={value.minor / 10 ** digits}
          format={{
            style: "currency",
            currency: value.currency,
            minimumFractionDigits: cents ? digits : 0,
            maximumFractionDigits: digits,
          }}
          locales={value.currency === "INR" ? "en-IN" : "en"}
        />
      </span>
      <span className="sr">{formatMoney(value)}</span>
    </>
  );
}
