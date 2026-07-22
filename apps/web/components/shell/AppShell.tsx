"use client";

import { Sidebar } from "./Sidebar";
import { useSidebar } from "./SidebarContext";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <div className="relative z-10 min-h-screen">
      <Sidebar />
      <div
        className={[
          "min-h-screen transition-[padding] duration-200 ease-out",
          // No left padding on mobile (drawer overlays). Desktop follows rail width.
          collapsed ? "md:pl-[72px]" : "md:pl-sidebar",
        ].join(" ")}
      >
        <main className="mx-auto min-h-screen max-w-content px-4 pb-16 pt-0 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
