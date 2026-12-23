import { addDays, type Day } from "./dates";

const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
/** RFC 5545 asks for lines of at most 75 octets, continued with a leading space. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = "",
    size = 0;
  for (const ch of line) {
    const code = ch.codePointAt(0) ?? 0;
    const bytes = code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    if (size + bytes > 73) {
      parts.push(part);
      part = "";
      size = 0;
    }
    part += ch;
    size += bytes;
  }
  return [...parts, part].join("\r\n ");
}
export type CalendarEvent = { id: string; on: Day; title: string; note: string; url?: string };
export function toIcs(events: CalendarEvent[], stamp: string): string {
  const compact = (d: string) => d.replace(/[-:]/g, "");
  return `${[
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Owed//Deadlines//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Owed",
    ...events.flatMap((e) => [
      "BEGIN:VEVENT",
      `UID:${esc(e.id)}@owed`,
      `DTSTAMP:${compact(stamp).replace(/\.\d+/, "")}`,
      `DTSTART;VALUE=DATE:${compact(e.on)}`,
      `DTEND;VALUE=DATE:${compact(addDays(e.on, 1))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.note)}`,
      ...(e.url ? [`URL:${e.url}`] : []),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:PT9H",
      `DESCRIPTION:${esc(e.title)}`,
      "END:VALARM",
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n")}\r\n`;
}
