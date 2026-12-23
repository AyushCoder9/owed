import type { CaseType } from "@owed/core";
import type { SVGProps } from "react";

/** One set, drawn on a 24 grid with a 2.25 stroke and square ends, like airport signs. */
const P = {
  arrow: <path d="M4 12h15M13 5.5 19.5 12 13 18.5" />,
  back: <path d="M20 12H5M11 5.5 4.5 12l6.5 6.5" />,
  down: <path d="M12 4v15M5.5 13 12 19.5 18.5 13" />,
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  check: <path d="m4.5 12.5 5 5L19.5 7" />,
  cross: <path d="m5.5 5.5 13 13M18.5 5.5l-13 13" />,
  question: (
    <>
      <path d="M8 9a4 4 0 1 1 5.6 3.7c-1 .5-1.6 1.2-1.6 2.3" />
      <path d="M12 18.6v.1" strokeWidth="3" />
    </>
  ),
  doc: <path d="M6 3.5h8l4 4v13H6zM9.5 12h5M9.5 16h5" />,
  scan: <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16" />,
  letter: <path d="M3.5 6h17v12.5h-17zM3.5 7l8.5 6.5L20.500 7" />,
  shield: <path d="M12 3.500 19 6v6c0 4.500-3 7-7 8.500-4-1.500-7-4-7-8.500V6zM9 12l2.200 2.200L15.200 10" />,
  speech: <path d="M3.500 5h17v11.500H11L6.500 20.500v-4h-3z" />,
  phone: (
    <path d="M7 3.500 10 8 8 10.500c1.200 2.400 3.100 4.300 5.500 5.500L16 14l4.500 3-1 3.500C11 21 3 13 3.500 4.500z" />
  ),
  calendar: <path d="M4 5.500h16V20H4zM4 10h16M8.500 3v4M15.500 3v4" />,
  bell: <path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1h-15zM10 20.500h4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 7v5.200l3.500 2" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M9 8.500h6M9 11.500h6M9.500 8.500c5 0 5 5.500 0 5.500l4.500 3.500" />
    </>
  ),
  plane: (
    <path
      d="M10 13.500 3.500 11V9.500L10 10l1-6.500h1.800L14.500 10.300 20.500 11v2l-6 .7-1.700 6.800H11z"
      fill="currentColor"
      stroke="none"
    />
  ),
  bank: <path d="M3.500 9 12 4l8.500 5zM5 20h14M6.500 9.500V17M12 9.500V17M17.500 9.500V17" />,
  card: <path d="M3.500 5.500h17v13h-17zM3.500 10h17M7 15h4" />,
  bag: <path d="M5 8.500h14l1 12H4zM8.500 11V7a3.500 3.500 0 0 1 7 0v4" />,
  box: <path d="M4 8 12 4l8 4v8.500l-8 4-8-4zM4 8l8 4 8-4M12 12v8.500" />,
  tool: (
    <path
      d="M14 7.500a4.500 4.500 0 0 1 5.800-3.700L17 6.600l.7 2 2 .7 2.300-2.300A4.500 4.500 0 0 1 15.500 12L8 19.500 4.500 16 12 8.500z"
      transform="translate(-1 0)"
    />
  ),
  key: (
    <>
      <circle cx="8" cy="15.500" r="4" />
      <path d="m11 12.500 8.500-8.500M15.500 8l3 3" />
    </>
  ),
  invoice: <path d="M5.500 3.500h13v17l-3.200-2-3.300 2-3.300-2-3.200 2zM9 8.500h6M9 12.500h6" />,
  repeat: <path d="M5 11V8.500h13L15 5M19 13v2.500H6L9 19" />,
  download: <path d="M12 3.500V15M7 10.500l5 5 5-5M4.500 20h15" />,
  trash: <path d="M4 6.500h16M9 6V3.500h6V6M6 6.500l1 14h10l1-14" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M3.500 12h17M12 3.500c-5 5-5 12 0 17M12 3.500c5 5 5 12 0 17" />
    </>
  ),
  lock: <path d="M5.500 10.500h13V20h-13zM8.500 10V7.500a3.500 3.500 0 0 1 7 0V10" />,
  mic: (
    <path d="M12 3.500a2.500 2.500 0 0 1 2.500 2.500v5a2.500 2.500 0 0 1-5 0V6A2.500 2.500 0 0 1 12 3.500zM6 11a6 6 0 0 0 12 0M12 17v3.500" />
  ),
  camera: (
    <>
      <path d="M3.500 7.500h4L9.500 5h5l2 2.500h4V19h-17z" />
      <circle cx="12" cy="13" r="3.200" />
    </>
  ),
  flag: <path d="M5.500 21V4h13l-3 4.500 3 4.500h-13" />,
  quote: (
    <path
      d="M5 17V11.500L8 7h2.500L9 11.500h1.500V17zM13.500 17v-5.500l3-4.500H19l-1.500 4.500H19V17z"
      fill="currentColor"
      stroke="none"
    />
  ),
  belt: <path d="M7 8h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8zM9.500 8V4.500h5V8M7 12h.01M12 12h.01M17 12h.01" />,
  copy: <path d="M8.500 8.500h11v11h-11zM15.500 8V4.500h-11v11H8" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400" />
    </>
  ),
};
export type IconName = keyof typeof P;
export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="square"
      aria-hidden="true"
      {...rest}
    >
      {P[name]}
    </svg>
  );
}
export const TYPE_ICON: Record<CaseType, IconName> = {
  flight: "plane",
  payment: "bank",
  charge: "card",
  refund: "box",
  order: "bag",
  product: "tool",
  deposit: "key",
  invoice: "invoice",
};
