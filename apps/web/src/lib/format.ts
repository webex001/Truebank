import { useTranslation } from "react-i18next";
import type { Currency } from "../api/types";

export const localeFor = (language: string) =>
  language.startsWith("cy") ? "cy-GB" : "en-GB";

type SignDisplay = "auto" | "always" | "exceptZero" | "never";

/** Formats integer minor units (pence/cents) as a localised currency string. */
export function formatMoney(
  minor: number,
  currency: Currency,
  language = "en",
  signDisplay: SignDisplay = "auto",
) {
  return new Intl.NumberFormat(localeFor(language), {
    style: "currency",
    currency,
    signDisplay,
  }).format(minor / 100);
}

// Some runtimes (e.g. Electron/embedded Chromium builds, Node without full ICU)
// ship without Welsh locale data and silently fall back to English month names.
const WELSH_MONTHS_LONG = [
  "Ionawr",
  "Chwefror",
  "Mawrth",
  "Ebrill",
  "Mai",
  "Mehefin",
  "Gorffennaf",
  "Awst",
  "Medi",
  "Hydref",
  "Tachwedd",
  "Rhagfyr",
];
const WELSH_MONTHS_SHORT = [
  "Ion",
  "Chwef",
  "Maw",
  "Ebr",
  "Mai",
  "Meh",
  "Gorff",
  "Awst",
  "Medi",
  "Hyd",
  "Tach",
  "Rhag",
];
const hasWelshIntl = () =>
  Intl.DateTimeFormat.supportedLocalesOf(["cy"]).length > 0;

function londonParts(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/London",
  }).formatToParts(new Date(iso));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return { day: get("day"), month: get("month") - 1, year: get("year") };
}

export function formatDate(
  iso: string,
  language = "en",
  style: "short" | "long" = "short",
) {
  if (language.startsWith("cy") && !hasWelshIntl()) {
    const { day, month, year } = londonParts(iso);
    return `${day} ${(style === "short" ? WELSH_MONTHS_SHORT : WELSH_MONTHS_LONG)[month]} ${year}`;
  }
  return new Intl.DateTimeFormat(localeFor(language), {
    day: "numeric",
    month: style === "short" ? "short" : "long",
    year: "numeric",
    timeZone: "Europe/London",
  }).format(new Date(iso));
}

export function formatMonth(yyyyMm: string, language = "en") {
  if (language.startsWith("cy") && !hasWelshIntl()) {
    return WELSH_MONTHS_SHORT[Number(yyyyMm.slice(5, 7)) - 1] ?? yyyyMm;
  }
  return new Intl.DateTimeFormat(localeFor(language), {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${yyyyMm}-01T00:00:00Z`));
}

/**
 * Parses what a user typed into an amount field into integer minor units,
 * without going through floating point ("0.1 + 0.2" problems).
 * Accepts "12", "12.5", "12.50", "1,250.00", "£12.50". Returns null if invalid.
 */
export function parseAmountToMinor(input: string): number | null {
  const cleaned = input.trim().replace(/[£€,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole = "0", fraction = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function formatSortCode(sortCode: string) {
  return sortCode.replace(/-/g, "‑"); // non-breaking hyphens keep it on one line
}

/** Formatting helpers bound to the current UI language. */
export function useFormat() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  return {
    money: (minor: number, currency: Currency, signDisplay?: SignDisplay) =>
      formatMoney(minor, currency, lang, signDisplay),
    date: (iso: string, style?: "short" | "long") =>
      formatDate(iso, lang, style),
    month: (yyyyMm: string) => formatMonth(yyyyMm, lang),
    percent: (bps: number) =>
      new Intl.NumberFormat(localeFor(lang), {
        style: "percent",
        minimumFractionDigits: 1,
      }).format(bps / 10_000),
  };
}
