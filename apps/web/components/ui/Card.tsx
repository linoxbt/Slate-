export function Card({
  children,
  className = "",
  padded = true,
  id,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={`rounded-card border border-border bg-card shadow-glow ${padded ? "p-5" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
