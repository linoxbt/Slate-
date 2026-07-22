export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-border px-5 py-8">
      <div className="text-sm font-medium text-ink">{title}</div>
      <p className="max-w-md text-sm text-ink-muted">{body}</p>
    </div>
  );
}
