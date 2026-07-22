export function Bar({
  value,
  max = 100,
  tone = "amber",
  className = "",
}: {
  value: number;
  max?: number;
  tone?: "amber" | "mint" | "rust" | "info";
  className?: string;
}) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  const colors = {
    amber: "bg-amber",
    mint: "bg-mint",
    rust: "bg-rust",
    info: "bg-info",
  };
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-elevated ${className}`}>
      <div className={`h-full rounded-full ${colors[tone]} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}
