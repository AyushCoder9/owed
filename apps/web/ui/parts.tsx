"use client";
import { type Airport, findAirports, type Text, type Turn } from "@owed/core";
import { type ReactNode, useEffect, useState } from "react";
import {
  Button as AriaButton,
  Slider as AriaSlider,
  Switch as AriaSwitch,
  type ButtonProps,
  ComboBox,
  Dialog,
  DialogTrigger,
  Heading,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Modal,
  ModalOverlay,
  Popover,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  ToggleButton,
  ToggleButtonGroup,
} from "react-aria-components";
import { tx, useLang } from "../lib/i18n";
import { Icon, type IconName } from "./icons";

export function Button({
  kind = "",
  size = "",
  icon,
  children,
  className = "",
  ...rest
}: Omit<ButtonProps, "children" | "className"> & {
  kind?: "solid" | "go" | "quiet" | "";
  size?: "small" | "";
  icon?: IconName;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <AriaButton {...rest} className={`btn ${kind} ${size} ${className}`}>
      {icon && <Icon name={icon} size={size ? 18 : 20} />}
      {children}
    </AriaButton>
  );
}

const TURN: Record<Turn, { text: Text; icon: IconName }> = {
  yours: { text: tx("Your turn", "आपकी बारी"), icon: "arrow" },
  theirs: { text: tx("Their turn", "उनकी बारी"), icon: "clock" },
  back: { text: tx("Back with you", "आपके पास वापस"), icon: "check" },
  done: { text: tx("Closed", "बंद"), icon: "cross" },
};
export function TurnSign({ turn }: { turn: Turn }) {
  const { t } = useLang();
  return (
    <span className={`sign ${turn}`} key={turn} style={{ animation: "flip .45s var(--out)" }} data-testid="turn">
      <span>
        <Icon name={TURN[turn].icon} size={20} />
      </span>
      {t(TURN[turn].text)}
    </span>
  );
}

export function Choices({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: string; label: ReactNode }[];
  value?: string | null;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      className="choices"
      selectionMode="single"
      selectedKeys={value ? [value] : []}
      onSelectionChange={(keys) => {
        const [k] = keys;
        if (k !== undefined) onChange(String(k));
      }}
    >
      {options.map((o) => (
        <ToggleButton key={o.id} id={o.id} className="choice">
          {o.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export function Switch({
  children,
  ...rest
}: {
  children: ReactNode;
  isSelected?: boolean;
  onChange?: (v: boolean) => void;
  isDisabled?: boolean;
}) {
  return (
    <AriaSwitch {...rest} className="switch">
      <span className="rail" />
      {children}
    </AriaSwitch>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  show,
  limits = [],
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  show: (v: number) => string;
  limits?: { at: number; label: string }[];
  onChange: (v: number) => void;
}) {
  return (
    <AriaSlider
      className="slider"
      value={value}
      minValue={min}
      maxValue={max}
      step={step}
      onChange={(v) => onChange(v as number)}
    >
      <div className="row between">
        <Label className="label">{label}</Label>
        <SliderOutput className="num wide">{show(value)}</SliderOutput>
      </div>
      <SliderTrack className="track" style={{ marginTop: limits.length ? "1.4rem" : 0 }}>
        {limits.map((l) => (
          <span key={l.at} className="limit" style={{ left: `${((l.at - min) / (max - min)) * 100}%` }}>
            <span>{l.label}</span>
          </span>
        ))}
        <SliderThumb className="thumb" />
      </SliderTrack>
    </AriaSlider>
  );
}

export function Ask({
  trigger,
  title,
  children,
}: {
  trigger: ReactNode;
  title: string;
  children: (close: () => void) => ReactNode;
}) {
  return (
    <DialogTrigger>
      {trigger}
      <ModalOverlay className="veil" isDismissable>
        <Modal>
          <Dialog className="dialog">
            {({ close }) => (
              <div className="stack">
                <Heading slot="title" className="wide" style={{ fontSize: "1.4rem" }}>
                  {title}
                </Heading>
                {children(close)}
              </div>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

/** A question that must be answered before going on. Closing it counts as no. */
export function Consent({
  title,
  yes,
  no,
  onAnswer,
  children,
}: {
  title: string;
  yes: string;
  no: string;
  onAnswer: (yes: boolean) => void;
  children: ReactNode;
}) {
  return (
    <ModalOverlay className="veil" isOpen isDismissable onOpenChange={(open) => !open && onAnswer(false)}>
      <Modal>
        <Dialog className="dialog" role="alertdialog">
          <div className="stack">
            <Heading slot="title" className="wide" style={{ fontSize: "1.4rem" }}>
              {title}
            </Heading>
            <p>{children}</p>
            <div className="row">
              <Button kind="solid" onPress={() => onAnswer(true)}>
                {yes}
              </Button>
              <Button onPress={() => onAnswer(false)}>{no}</Button>
            </div>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

export function AirportField({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: Airport | null;
  onChange: (a: Airport) => void;
}) {
  const { t } = useLang();
  const [text, setText] = useState(value ? `${value.city} (${value.code})` : "");
  const items = findAirports(text.replace(/\s*\(.*$/, "")).map((a) => ({ ...a, id: a.code }));
  return (
    <ComboBox
      className="field"
      inputValue={text}
      onInputChange={setText}
      items={items}
      allowsEmptyCollection
      menuTrigger="input"
      onSelectionChange={(key) => {
        const a = items.find((x) => x.code === key);
        if (a) {
          const { id: _, ...airport } = a;
          setText(`${a.city} (${a.code})`);
          onChange(airport);
        }
      }}
    >
      <Label>{label}</Label>
      <Input className="input" placeholder={t(tx("City or airport code", "शहर या हवाई अड्डा कोड"))} />
      <Popover className="popover">
        <ListBox
          renderEmptyState={() => <p className="option soft">{t(tx("No airport found", "कोई हवाई अड्डा नहीं मिला"))}</p>}
        >
          {(a: Airport & { id: string }) => (
            <ListBoxItem className="option" textValue={`${a.city} (${a.code})`}>
              <b>{a.city}</b> <span className="code">{a.code}</span>
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

export function CopyButton({
  text,
  onCopied,
  children,
}: {
  text: string;
  onCopied?: () => void;
  children?: ReactNode;
}) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(id);
  }, [done]);
  return (
    <Button
      icon={done ? "check" : "copy"}
      onPress={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        onCopied?.();
      }}
    >
      {done ? t(tx("Copied", "कॉपी हुआ")) : (children ?? t(tx("Copy", "कॉपी करें")))}
    </Button>
  );
}

export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <AriaButton
      className="btn quiet small"
      aria-label={lang === "en" ? "हिन्दी में बदलें" : "Switch to English"}
      onPress={() => setLang(lang === "en" ? "hi" : "en")}
    >
      <Icon name="globe" size={18} />
      <span lang={lang === "en" ? "hi" : "en"}>{lang === "en" ? "हिन्दी" : "English"}</span>
    </AriaButton>
  );
}
