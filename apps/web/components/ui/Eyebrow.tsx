export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint ${className}`}>
      {children}
    </div>
  );
}
