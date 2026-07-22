const map: Record<string, string> = {
  A1: "bg-mint/20 text-mint border-mint/40",
  A2: "bg-mint/15 text-mint border-mint/30",
  A3: "bg-mint/10 text-mint border-mint/25",
  B1: "bg-info/20 text-info border-info/40",
  B2: "bg-info/15 text-info border-info/30",
  C1: "bg-amber/20 text-amber border-amber/40",
  C2: "bg-amber/15 text-amber border-amber/30",
  D: "bg-rust/20 text-rust border-rust/40",
};

export function RatingChip({ rating }: { rating: string | null | undefined }) {
  if (!rating) return <span className="font-mono text-ink-faint">—</span>;
  return (
    <span
      className={`inline-flex min-w-[2.25rem] items-center justify-center rounded-control border px-2 py-0.5 font-mono text-xs font-semibold ${map[rating] ?? "bg-elevated text-ink-muted border-border"}`}
    >
      {rating}
    </span>
  );
}
