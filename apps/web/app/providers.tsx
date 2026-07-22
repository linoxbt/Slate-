"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import "@rainbow-me/rainbowkit/styles.css";
import { trpc, makeTrpcClient } from "@/lib/trpc";
import { wagmiConfig } from "@/lib/wagmi";
import { SidebarProvider } from "@/components/shell/SidebarContext";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5_000,
            refetchOnWindowFocus: true,
            retry: 1,
          },
        },
      }),
  );
  const [trpcClient] = useState(() => makeTrpcClient());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={darkTheme({
            accentColor: "#EAB24C",
            accentColorForeground: "#0B0E14",
            borderRadius: "medium",
            fontStack: "system",
            overlayBlur: "small",
          })}
          modalSize="compact"
          appInfo={{
            appName: "Slate",
            learnMoreUrl: "https://docs.arc.io",
          }}
        >
          <trpc.Provider client={trpcClient} queryClient={queryClient}>
            <SidebarProvider>{children}</SidebarProvider>
          </trpc.Provider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
