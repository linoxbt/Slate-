"use client";

import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { NetworkBadge } from "./NetworkBadge";
import { DesktopCollapseButton, MobileMenuButton } from "./Sidebar";
import { Button } from "@/components/ui/Button";

export function Topbar({ title, crumb }: { title: string; crumb?: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border/80 bg-base/70 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <MobileMenuButton />
        <DesktopCollapseButton />
        <div className="min-w-0">
          <div className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            {crumb ?? "Slate"}
          </div>
          <h1 className="truncate text-base font-semibold tracking-tight text-ink">{title}</h1>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <NetworkBadge />
        <a
          href="https://docs.arc.io"
          target="_blank"
          rel="noreferrer"
          className="hidden text-sm text-ink-muted hover:text-ink lg:inline"
        >
          Docs
        </a>
        <Link href="/pool" className="hidden sm:inline-flex">
          <Button className="text-xs sm:text-sm">Supply USDC</Button>
        </Link>
        <div className="hidden sm:block">
          <ConnectButton chainStatus="icon" accountStatus="address" showBalance={false} />
        </div>
      </div>
    </header>
  );
}
