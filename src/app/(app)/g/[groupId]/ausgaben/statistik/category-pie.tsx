import { pieSegments } from "@/lib/domain/expense-stats";
import { formatCents } from "@/lib/domain/money";

const COLORS: Record<string, string> = {
  allgemein: "#94a3b8",
  essen: "#f59e0b",
  unterkunft: "#6366f1",
  transport: "#0ea5e9",
  freizeit: "#10b981",
  einkauf: "#ec4899",
  sonstiges: "#a78bfa",
};
const FALLBACK = "#64748b";

type Row = { key: string; label: string; cents: number; count: number };

const R = 50;
const point = (fraction: number) => {
  const angle = fraction * 2 * Math.PI - Math.PI / 2;
  return `${50 + R * Math.cos(angle)} ${50 + R * Math.sin(angle)}`;
};

/** Pie chart per category. Every value is also written out in the legend. */
export function CategoryPie({ rows }: { rows: Row[] }) {
  const segments = pieSegments(rows);
  if (segments.length === 0) return <p className="text-sm text-muted-foreground">Keine Daten.</p>;
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const total = segments.reduce((a, s) => a + s.cents, 0);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <svg viewBox="0 0 100 100" className="size-44 shrink-0" role="img" aria-label="Kreisdiagramm der Ausgaben nach Kategorie">
        {segments.length === 1 ? (
          <circle cx="50" cy="50" r={R} fill={COLORS[segments[0].key] ?? FALLBACK} />
        ) : (
          segments.map((s) => (
            <path
              key={s.key}
              d={`M 50 50 L ${point(s.start)} A ${R} ${R} 0 ${s.fraction > 0.5 ? 1 : 0} 1 ${point(s.end)} Z`}
              fill={COLORS[s.key] ?? FALLBACK}
              className="stroke-card"
              strokeWidth="1"
            />
          ))
        )}
      </svg>
      <ul className="flex w-full flex-col gap-2 text-sm">
        {segments.map((s) => {
          const row = byKey.get(s.key);
          return (
            <li key={s.key} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className="size-3 shrink-0 rounded-sm"
                  style={{ backgroundColor: COLORS[s.key] ?? FALLBACK }}
                />
                <span className="truncate">{row?.label ?? s.key}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                {formatCents(s.cents)}
                <span className="text-muted-foreground">
                  {" "}
                  · {Math.round((s.cents / total) * 100)} % · {row?.count ?? 0}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
