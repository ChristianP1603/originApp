export type TextSegment = { type: "text"; value: string } | { type: "link"; href: string; value: string };

const URL_RE = /https?:\/\/[^\s<>"']+/g;
// Punctuation that usually ends a sentence rather than a link.
const TRAILING_CHAR = /[.,;:!?)\]}]$/;
const OPENING: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

/**
 * Removes sentence punctuation from the end of a URL. A closing bracket stays
 * if the URL has a matching opening one, so "https://de.wikipedia.org/wiki/X_(Y)"
 * is kept whole while "(siehe https://a.de)" loses the ")".
 */
function trimTrailing(url: string): string {
  let result = url;
  while (TRAILING_CHAR.test(result)) {
    const last = result.slice(-1);
    const open = OPENING[last];
    if (open) {
      const opens = result.split(open).length - 1;
      const closes = result.split(last).length - 1;
      if (closes <= opens) break;
    }
    result = result.slice(0, -1);
  }
  return result;
}

/**
 * Splits plain text into text and http(s) link segments. Only http and https
 * are recognised, so the result is safe to render as anchors.
 */
export function splitLinks(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_RE)) {
    const start = match.index ?? 0;
    let url = match[0];
    url = trimTrailing(url);

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
    } catch {
      continue;
    }

    if (start > last) segments.push({ type: "text", value: text.slice(last, start) });
    segments.push({ type: "link", href: url, value: url });
    last = start + url.length;
  }
  if (last < text.length) segments.push({ type: "text", value: text.slice(last) });
  return segments;
}
