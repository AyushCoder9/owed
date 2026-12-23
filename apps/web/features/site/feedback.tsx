"use client";
import { useState } from "react";
import { api, errorText } from "../../lib/client/api";
import { tx, useLang } from "../../lib/i18n";
import { Button } from "../../ui/parts";

export function Feedback() {
  const { t } = useLang();
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("feedback", { body: { text, page: location.pathname } });
          setText("");
          setNote(t(tx("Thank you. We read every one.", "धन्यवाद। हम हर संदेश पढ़ते हैं।")));
        } catch (x) {
          setNote(errorText(x));
        }
      }}
    >
      <label className="label" htmlFor="feedback">
        {t(tx("Your message. Leave out personal details.", "आपका संदेश। निजी जानकारी न लिखें।"))}
      </label>
      <textarea
        id="feedback"
        className="input"
        required
        minLength={3}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" kind="solid">
        {t(tx("Send feedback", "राय भेजें"))}
      </Button>
      {note && (
        <p role="status" className="note">
          {note}
        </p>
      )}
    </form>
  );
}
