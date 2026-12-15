export type TextSegment = { type: "text"; value: string } | { type: "link"; href: string; value: string };

const URL_RE = /https?:\/\/[^\s<>"']+/g;
// Punctuation that usually ends a sentence rather than a link.
const TRAILING = /[.,;:!?)\]}]+$/;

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
    const trailing = TRAILING.exec(url)?.[0] ?? "";
    if (trailing) url = url.slice(0, -trailing.length);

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
