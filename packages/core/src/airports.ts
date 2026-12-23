import raw from "./airports.data";
import type { Airport } from "./facts";

type Row = Airport & { large: boolean };
let table: Map<string, Row> | undefined;
/** Parsed on first use, because most visits never need it. */
function all(): Map<string, Row> {
  table ??= new Map(
    raw.split("\n").map((line) => {
      const [code = "", city = "", country = "", lat, lon, large] = line.split("|");
      return [code, { code, city, country, lat: Number(lat), lon: Number(lon), large: large === "1" }];
    }),
  );
  return table;
}
const plain = ({ large: _, ...airport }: Row): Airport => airport;

export function airportByCode(code: string): Airport | null {
  const row = all().get(code.toUpperCase());
  return row ? plain(row) : null;
}

/** Best matches for a code or city, big airports first. */
export function findAirports(query: string, limit = 6): Airport[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const score = (a: Row) =>
    a.code.toLowerCase() === q
      ? 4
      : (a.city.toLowerCase().startsWith(q) ? 2 : a.city.toLowerCase().includes(q) ? 1 : 0) &&
        (a.large ? 1 : 0) + (a.city.toLowerCase().startsWith(q) ? 2 : 1);
  return [...all().values()]
    .map((a) => ({ a, s: score(a) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || x.a.city.localeCompare(y.a.city))
    .slice(0, limit)
    .map((x) => plain(x.a));
}
