export function ErrorState({ title, error, fix }: { title: string; error: string; fix?: string }) {
  return (
    <div className="rounded-card border border-rust/40 bg-rust/10 px-5 py-4">
      <div className="text-sm font-medium text-rust">{title}</div>
      <p className="mt-1 font-mono text-xs text-ink-muted">{error}</p>
      {fix ? <p className="mt-2 text-xs text-ink-muted">{fix}</p> : null}
    </div>
  );
}
