"use client";
import { useState, useEffect } from "react";
import { LogOut, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "./brand-logo";
import { ClinicDate } from "./clinic";
import { api } from "@/lib/api-client";
import { ROLE_LABEL, type SessionUser } from "@/shared/schemas/auth";

export function AppShell({
  user,
  children,
  preview = false,
}: {
  user: SessionUser;
  children: React.ReactNode;
  preview?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  async function logout() {
    setBusy(true);
    try {
      if (!preview) await api("/api/auth/logout", { method: "POST" });
      location.replace("/login");
    } catch {
      toast.error("Couldn’t log out. Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className="flex h-dvh flex-col">
      <header className="bg-card border-b">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-8 sm:py-4">
          <div className="lineup text-lg font-semibold tracking-tight sm:text-xl">
            <BrandLogo className="size-8 sm:size-10" />
            ShifaCare
          </div>
          <div className="text-muted-foreground order-last flex w-full justify-center md:order-none md:w-auto">
            <ClinicDate />
          </div>
          <div className="lineup">
            <span className="tag hidden size-10 justify-center text-sm sm:flex">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .slice(-2)
                .join("")}
            </span>
            <div className="mr-1 text-xs sm:mr-4 sm:text-sm">
              <strong className="font-semibold">{user.name}</strong>
              <div className="hint text-xs">
                {ROLE_LABEL[user.role]}
                {preview ? " · Preview" : ""}
              </div>
            </div>
            <button
              className="action"
              disabled={busy}
              aria-label="Log out"
              onClick={logout}
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>
      {offline && (
        <div
          role="alert"
          className="lineup justify-center bg-amber-50 p-2 text-sm"
        >
          <WifiOff size={16} /> Offline · Information may be out of date
        </div>
      )}
      <main className="mx-auto min-h-0 w-full max-w-[1360px] flex-1 px-3 py-3 sm:px-8 sm:py-6">
        {children}
      </main>
    </div>
  );
}
