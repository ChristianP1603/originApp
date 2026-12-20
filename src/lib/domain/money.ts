/**
 * Money helpers. Amounts are always integer cents; floats never carry money.
 */

export const MAX_AMOUNT_CENTS = 100_000_000; // 1,000,000.00 EUR

/**
 * Parses user input such as "12", "12,5", "12,50" or "1.234,56" into cents.
 * Returns null for anything that is not a plain non-negative euro amount
 * with at most two decimals and not above MAX_AMOUNT_CENTS.
 */
export function parseEuroToCents(input: string): number | null {
  const trimmed = input.trim().replace(/\s/g, "").replace(/€$/, "");
  if (trimmed === "") return null;

  // German format: "." groups thousands, "," is the decimal separator.
  // A lone "." followed by one or two digits is accepted as a decimal point
  // ("12.50"), which is what phone keyboards often produce.
  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(trimmed)) {
    normalized = trimmed.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+([.,]\d{1,2})?$/.test(trimmed)) {
    normalized = trimmed.replace(",", ".");
  } else {
    return null;
  }

  const [whole, fraction = ""] = normalized.split(".");
  if (whole.length > 9) return null;
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= MAX_AMOUNT_CENTS ? cents : null;
}

/** Formats integer cents as "1.234,56 €" (negative: "-1.234,56 €"). */
export function formatCents(cents: number): string {
  if (!Number.isInteger(cents)) throw new Error("cents must be an integer");
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  const wholeText = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${wholeText},${fraction} €`;
}

/** Formats cents for an input field, e.g. 1250 -> "12,50". */
export function centsToInputValue(cents: number): string {
  return formatCents(cents).replace(" €", "").replace(/\./g, "");
}

/** Parses "33", "33,5" or "12.25" percent into basis points (1 % = 100). Max 100 %. */
export function parsePercentToBasisPoints(input: string): number | null {
  const t = input.trim().replace(/\s/g, "").replace(/%$/, "");
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(t)) return null;
  const [whole, fraction = ""] = t.replace(",", ".").split(".");
  const bp = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return bp <= 10_000 ? bp : null;
}
