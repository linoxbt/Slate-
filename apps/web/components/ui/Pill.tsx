const tones: Record<string, string> = {
  healthy: "bg-mint/15 text-mint border-mint/30",
  high: "bg-amber/15 text-amber border-amber/30",
  thin: "bg-info/15 text-info border-info/30",
  delinquent: "bg-rust/15 text-rust border-rust/30",
  default: "bg-elevated text-ink-muted border-border",
};

export function Pill({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: keyof typeof tones | string;
}) {
  const cls = tones[tone] ?? tones.default;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${cls}`}>
      {children}
    </span>
  );
}
