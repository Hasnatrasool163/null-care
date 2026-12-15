"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { useState } from "react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={client}>
        <TooltipProvider delayDuration={250} skipDelayDuration={150}>
          {children}
        </TooltipProvider>
        <Toaster
          position="top-center"
          toastOptions={{
            classNames: {
              toast:
                "!bg-card !text-foreground !border-border !rounded-xl !shadow-elev-3 !font-sans",
              description: "!text-muted-foreground",
              success: "[&_[data-icon]]:!text-success",
              error: "[&_[data-icon]]:!text-destructive",
            },
          }}
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
