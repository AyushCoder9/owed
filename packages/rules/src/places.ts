export const EU = [
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
] as const;
/** EC 261 also applies in Iceland, Norway, Liechtenstein and Switzerland by separate agreements. */
export const EC261_AREA = [...EU, "IS", "NO", "LI", "CH"] as const;
/** French regions with their own ISO codes that are part of the EU's territory. */
export const EU_AIRPORTS = [...EC261_AREA, "GP", "GF", "MQ", "RE", "YT", "MF"] as const;
