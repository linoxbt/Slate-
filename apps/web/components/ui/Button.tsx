import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-amber text-base hover:bg-amber-soft border-transparent",
  ghost: "bg-transparent text-ink border-border hover:bg-elevated",
  danger: "bg-rust/20 text-rust border-rust/40 hover:bg-rust/30",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-control border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
