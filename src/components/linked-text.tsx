import { splitLinks } from "@/lib/domain/linkify";
import { cn } from "@/lib/utils";

/** Plain text with clickable http(s) links; everything else is rendered as text. */
export function LinkedText({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("whitespace-pre-wrap break-words text-sm", className)}>
      {splitLinks(text).map((s, i) =>
        s.type === "link" ? (
          <a
            key={i}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            {s.value}
          </a>
        ) : (
          <span key={i}>{s.value}</span>
        ),
      )}
    </p>
  );
}
