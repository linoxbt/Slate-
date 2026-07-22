"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useSidebar } from "./SidebarContext";

const groups = [
  {
    label: "Protocol",
    items: [
      { href: "/overview", label: "Overview", icon: "◎" },
      { href: "/agents", label: "Agents", icon: "◈" },
      { href: "/agents", label: "Market", icon: "▦" },
    ],
  },
  {
    label: "Capital",
    items: [{ href: "/pool", label: "Pool", icon: "⬡" }],
  },
  {
    label: "Account",
    items: [{ href: "/overview#activity", label: "Activity", icon: "◉" }],
  },
];

function CollapseIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      {collapsed ? (
        <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function Sidebar() {
  const path = usePathname();
  const { collapsed, mobileOpen, toggleCollapsed, closeMobile } = useSidebar();

  const rail = (
    <aside
      className={[
        "flex h-full flex-col border-r border-border bg-base/95 backdrop-blur-md transition-[width] duration-200 ease-out",
        collapsed ? "w-[72px]" : "w-sidebar",
      ].join(" ")}
    >
      {/* Brand + collapse (desktop) */}
      <div className={`flex items-center gap-3 py-4 ${collapsed ? "justify-center px-2" : "px-4"}`}>
        <Link href="/overview" className="flex min-w-0 items-center gap-3" onClick={closeMobile}>
          <Image
            src="/slate-logo.jpg"
            alt="Slate"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-control border border-border object-cover"
            priority
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-ink">Slate</div>
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">Agent credit</div>
            </div>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={toggleCollapsed}
            className="ml-auto hidden h-8 w-8 items-center justify-center rounded-control border border-border text-ink-muted transition hover:bg-elevated hover:text-ink md:inline-flex"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <CollapseIcon collapsed={false} />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="mb-2 hidden justify-center md:flex">
          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-border text-ink-muted transition hover:bg-elevated hover:text-ink"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <CollapseIcon collapsed />
          </button>
        </div>
      )}

      <nav className={`flex-1 space-y-5 overflow-y-auto py-2 ${collapsed ? "px-2" : "px-3"}`}>
        {groups.map((g) => (
          <div key={g.label}>
            {!collapsed && (
              <div className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                {g.label}
              </div>
            )}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const active =
                  path === item.href || (item.href !== "/overview" && path.startsWith(item.href.split("#")[0]!));
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      title={item.label}
                      onClick={closeMobile}
                      className={[
                        "flex items-center rounded-control text-sm transition",
                        collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2",
                        active ? "bg-elevated text-ink" : "text-ink-muted hover:bg-elevated/60 hover:text-ink",
                      ].join(" ")}
                    >
                      <span className="font-mono text-xs text-amber" aria-hidden>
                        {item.icon}
                      </span>
                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={`border-t border-border ${collapsed ? "p-2" : "p-4"}`}>
        {!collapsed && (
          <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">Wallet</div>
        )}
        <div className={collapsed ? "flex justify-center" : "[&_button]:w-full"}>
          <ConnectButton
            chainStatus={collapsed ? "none" : "icon"}
            accountStatus={collapsed ? "avatar" : "address"}
            showBalance={false}
          />
        </div>
        {!collapsed && (
          <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
            Live reads from indexer + chain. No simulated agents or fake balances.
          </p>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop fixed rail */}
      <div className="fixed inset-y-0 left-0 z-30 hidden md:block">{rail}</div>

      {/* Mobile drawer */}
      <div
        className={[
          "fixed inset-0 z-40 md:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        ].join(" ")}
      >
        <div
          className={[
            "absolute inset-0 bg-base/70 backdrop-blur-sm transition-opacity",
            mobileOpen ? "opacity-100" : "opacity-0",
          ].join(" ")}
          onClick={closeMobile}
          aria-hidden
        />
        <div
          className={[
            "absolute inset-y-0 left-0 flex w-sidebar max-w-[85vw] transform shadow-2xl transition-transform duration-200",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          ].join(" ")}
        >
          {/* Force expanded labels in mobile drawer */}
          <div className="flex h-full w-full flex-col border-r border-border bg-base">
            <div className="flex items-center justify-between px-4 py-4">
              <Link href="/overview" className="flex items-center gap-3" onClick={closeMobile}>
                <Image
                  src="/slate-logo.jpg"
                  alt="Slate"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-control border border-border object-cover"
                />
                <div>
                  <div className="text-sm font-semibold text-ink">Slate</div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">Agent credit</div>
                </div>
              </Link>
              <button
                type="button"
                onClick={closeMobile}
                className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border text-ink-muted hover:bg-elevated hover:text-ink"
                aria-label="Close menu"
              >
                <CloseIcon />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
              {groups.map((g) => (
                <div key={g.label}>
                  <div className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                    {g.label}
                  </div>
                  <ul className="space-y-0.5">
                    {g.items.map((item) => {
                      const active =
                        path === item.href ||
                        (item.href !== "/overview" && path.startsWith(item.href.split("#")[0]!));
                      return (
                        <li key={item.label}>
                          <Link
                            href={item.href}
                            onClick={closeMobile}
                            className={`flex items-center gap-3 rounded-control px-3 py-2 text-sm transition ${
                              active ? "bg-elevated text-ink" : "text-ink-muted hover:bg-elevated/60 hover:text-ink"
                            }`}
                          >
                            <span className="font-mono text-xs text-amber">{item.icon}</span>
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="border-t border-border p-4">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">Wallet</div>
              <ConnectButton chainStatus="icon" accountStatus="address" showBalance={false} />
            </div>
          </div>
        </div>
      </div>

    </>
  );
}

export function MobileMenuButton({ className = "" }: { className?: string }) {
  const { toggleMobile, mobileOpen } = useSidebar();
  return (
    <button
      type="button"
      onClick={toggleMobile}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-control border border-border text-ink-muted transition hover:bg-elevated hover:text-ink md:hidden ${className}`}
      aria-label={mobileOpen ? "Close menu" : "Open menu"}
    >
      {mobileOpen ? <CloseIcon /> : <MenuIcon />}
    </button>
  );
}

export function DesktopCollapseButton({ className = "" }: { className?: string }) {
  const { collapsed, toggleCollapsed } = useSidebar();
  return (
    <button
      type="button"
      onClick={toggleCollapsed}
      className={`hidden h-9 w-9 items-center justify-center rounded-control border border-border text-ink-muted transition hover:bg-elevated hover:text-ink md:inline-flex ${className}`}
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
    >
      <CollapseIcon collapsed={collapsed} />
    </button>
  );
}
