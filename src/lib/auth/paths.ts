/** Paths reachable without being signed in. */
const PUBLIC_PATHS = ["/login", "/auth/callback", "/auth/auth-code-error", "/kalender"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

const DEFAULT_NEXT = "/gruppen";

/**
 * Turns an untrusted `next` parameter into a safe, same-origin relative path.
 * Anything that could leave the site (absolute URLs, protocol-relative URLs,
 * backslash tricks, control characters) falls back to the default.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return DEFAULT_NEXT;
  if (next.length > 512) return DEFAULT_NEXT;
  if (!next.startsWith("/")) return DEFAULT_NEXT;
  if (next.startsWith("//") || next.startsWith("/\\")) return DEFAULT_NEXT;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return DEFAULT_NEXT;

  // Final check: resolving against a dummy origin must keep that origin.
  try {
    const base = "http://internal.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return DEFAULT_NEXT;
    if (isPublicPath(url.pathname)) return DEFAULT_NEXT;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_NEXT;
  }
}
