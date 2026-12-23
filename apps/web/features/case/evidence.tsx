"use client";
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { canBeProved, proofFor, showValue } from "@owed/ai";
import { evidence, type FactKey, factDef, formatDay } from "@owed/core";
import { useEffect, useRef, useState } from "react";
import { Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button } from "../../ui/parts";
import { useCase } from "./store";

type Item = { id: string; name: string; use?: () => Promise<boolean> };

function Draggable({ item }: { item: Item }) {
  const ref = useRef<HTMLLIElement>(null);
  const [dragging, setDragging] = useState(false);
  useEffect(
    () =>
      ref.current
        ? draggable({
            element: ref.current,
            getInitialData: () => ({ docId: item.id }),
            onDragStart: () => setDragging(true),
            onDrop: () => setDragging(false),
          })
        : undefined,
    [item.id],
  );
  return (
    <li ref={ref} className="proof-doc" data-dragging={dragging}>
      <Icon name="doc" size={18} />
      <span>{item.name}</span>
    </li>
  );
}

function Slot({ k, children, open }: { k: FactKey; children: React.ReactNode; open: boolean }) {
  const ref = useRef<HTMLLIElement>(null);
  const [over, setOver] = useState(false);
  useEffect(
    () =>
      ref.current
        ? dropTargetForElements({
            element: ref.current,
            canDrop: () => open,
            getData: () => ({ key: k }),
            onDragEnter: () => setOver(true),
            onDragLeave: () => setOver(false),
            onDrop: () => setOver(false),
          })
        : undefined,
    [k, open],
  );
  return (
    <li ref={ref} className={`moment ${open ? "gap-in-proof" : ""}`} data-over={over}>
      {children}
    </li>
  );
}

export function EvidenceTab() {
  const { case: c, act, tray = [], onTried } = useCase();
  const { t, lang } = useLang();
  const items = evidence(c);
  const docs: Item[] = [...c.docs, ...tray.filter((x) => !c.docs.some((d) => d.id === x.id))];
  const attach = async (docId: string, key: FactKey) => {
    const doc = docs.find((x) => x.id === docId);
    if (doc?.use && !(await doc.use())) return;
    if (await act({ type: "attach-proof", key, docId })) onTried?.(6);
  };
  const latest = useRef(attach);
  latest.current = attach;
  useEffect(
    () =>
      monitorForElements({
        onDrop: ({ source, location }) => {
          const target = location.current.dropTargets[0];
          if (target) void latest.current(String(source.data.docId), target.data.key as FactKey);
        },
      }),
    [],
  );
  const missing = items.filter((e) => e.status === "told" && canBeProved(e.key)).length;

  return (
    <div className="evidence">
      <div className="stack">
        <h3 className="wide h3">
          {missing
            ? lang === "hi"
              ? `${missing} बातों का प्रमाण बाकी`
              : `${missing} ${missing === 1 ? "thing still needs" : "things still need"} proof`
            : t(tx("Everything that matters has proof", "हर ज़रूरी बात का प्रमाण है"))}
        </h3>
        <ol className="moments">
          {items.map((e) => {
            const open = e.status === "told" && canBeProved(e.key);
            return (
              <Slot key={e.key} k={e.key} open={open}>
                <span className="dot">
                  <Icon name={e.status === "proved" ? "check" : open ? "question" : "speech"} size={16} />
                </span>
                <div className="stack" style={{ "--gap": ".3rem" } as React.CSSProperties}>
                  <p className="soft small">
                    {e.on ? formatDay(e.on, lang === "hi" ? "hi-IN" : "en-GB") : t(factDef(e.key).label)}
                  </p>
                  <p style={{ fontWeight: 600 }}>
                    {e.on ? t(factDef(e.key).label) : showValue(e.key, e.fact.value, lang)}
                  </p>
                  {e.fact.span ? (
                    <p className="small">
                      {e.fact.span.end > e.fact.span.start ? `“${e.fact.span.quote}”` : e.fact.span.quote}
                    </p>
                  ) : open ? (
                    <>
                      <p className="small">{t(proofFor(e.key))}</p>
                      {docs.length > 0 && (
                        <MenuTrigger>
                          <Button size="small" icon="plus">
                            {t(tx("Attach a document", "दस्तावेज़ जोड़ें"))}
                          </Button>
                          <Popover className="popover">
                            <Menu onAction={(id) => void attach(String(id), e.key)}>
                              {docs.map((d) => (
                                <MenuItem key={d.id} id={d.id} className="option">
                                  {d.name}
                                </MenuItem>
                              ))}
                            </Menu>
                          </Popover>
                        </MenuTrigger>
                      )}
                    </>
                  ) : (
                    <p className="small soft">{t(tx("Your word is enough for this", "इसके लिए आपका कहना काफ़ी है"))}</p>
                  )}
                </div>
              </Slot>
            );
          })}
        </ol>
      </div>
      <aside className="stack">
        <h3 className="wide h3">{t(tx("Your documents", "आपके दस्तावेज़"))}</h3>
        <p className="soft small">
          {t(tx("Drag one onto a gap in the timeline.", "किसी एक को समयरेखा की खाली जगह पर खींचें।"))}
        </p>
        <ul className="stack" style={{ "--gap": ".5rem" } as React.CSSProperties}>
          {docs.map((d) => (
            <Draggable key={d.id} item={d} />
          ))}
        </ul>
      </aside>
    </div>
  );
}
