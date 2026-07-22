import { Card } from "./Card";
import { Eyebrow } from "./Eyebrow";
import { deltaLabel } from "@/lib/format";

export function Kpi({
  label,
  value,
  deltaPct,
  hint,
}: {
  label: string;
  value: string;
  deltaPct?: number | null;
  hint?: string;
}) {
  const d = deltaLabel(deltaPct);
  return (
    <Card className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-2 font-mono text-2xl font-medium tracking-tight text-ink tabular">{value}</div>
      <div className="mt-2 flex items-center gap-2 text-xs">
        <span
          className={
            d.tone === "up" ? "font-mono text-mint" : d.tone === "down" ? "font-mono text-rust" : "font-mono text-ink-faint"
          }
        >
          {d.text}
          {d.tone !== "flat" ? " 7d" : ""}
        </span>
        {hint ? <span className="text-ink-faint">{hint}</span> : null}
      </div>
    </Card>
  );
}
