"use client";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Navigation } from "./navigation";
import { ClinicDate } from "./clinic";
import { api, ApiClientError } from "@/lib/api-client";
import { ROLE_LABEL, type SessionUser } from "@/shared/schemas/auth";

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const [expired, setExpired] = useState(false);
  const queryClient = useQueryClient();
  const channelRef = useRef<BroadcastChannel | null>(null);
  const loggingOutRef = useRef(false);
  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("shifacare-session")
        : null;
    channelRef.current = channel;
    if (channel) {
      channel.onmessage = (e) => {
        if (loggingOutRef.current) return;
        if (e.data === "logout" || e.data === "login") {
          queryClient.clear();
          setExpired(true);
        }
      };
    }
    async function validate(force = false) {
      if (loggingOutRef.current || (!force && document.hidden) || !navigator.onLine) return;
      try {
        const current = await api<SessionUser>("/api/auth/me");
        if (current.id !== user.id || current.role !== user.role) {
          queryClient.clear();
          setExpired(true);
        }
      } catch (e) {
        if (e instanceof ApiClientError && e.status === 401) {
          queryClient.clear();
          setExpired(true);
        }
      }
    }
    const onPageShow = (e: PageTransitionEvent) => {
      void validate(e.persisted);
    };
    const onVisibility = () => {
      void validate();
    };
    const timer = setInterval(() => void validate(), 60000);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      channel?.close();
      channelRef.current = null;
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user.id, user.role, queryClient]);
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
    loggingOutRef.current = true;
    setBusy(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      queryClient.clear();
      channelRef.current?.postMessage("logout");
      location.replace("/login");
    } catch {
      loggingOutRef.current = false;
      toast.error("Couldn’t log out. Please try again.");
      setBusy(false);
    }
  }
  if (expired)
    return (
      <main className="grid min-h-dvh place-items-center p-5">
        <section className="surface space-y-4 p-6" role="alert">
          <h1 className="heading">Your session has changed</h1>
          <p className="hint">Please sign in again to continue.</p>
          <button
            className="action solid"
            onClick={() => location.replace("/login")}
          >
            Return to sign in
          </button>
        </section>
      </main>
    );
  return (
    <Navigation
      role={user.role}
      account={
        <>
          <div className="text-muted-foreground order-last flex w-full justify-center xl:order-none xl:w-auto">
            <ClinicDate />
          </div>
          <div className="lineup ml-auto">
            <span className="tag hidden size-10 justify-center text-sm sm:flex">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .slice(-2)
                .join("")}
            </span>
            <div className="mr-1 hidden text-xs sm:mr-4 sm:block sm:text-sm">
              <strong className="font-semibold">{user.name}</strong>
              <div className="hint text-xs">{ROLE_LABEL[user.role]}</div>
            </div>
            <button
              className="action"
              disabled={busy}
              aria-label="Log out"
              onClick={logout}
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">{busy ? "Signing out…" : "Log out"}</span>
            </button>
          </div>
        </>
      }
    >
      {offline && (
        <div
          role="alert"
          className="lineup justify-center bg-amber-50 p-2 text-sm"
        >
          <WifiOff size={16} /> Offline · Information may be out of date
        </div>
      )}
      <main className="mx-auto min-h-0 w-full max-w-[1360px] flex-1 overflow-y-auto px-3 py-3 sm:px-8 sm:py-6">
        {children}
      </main>
    </Navigation>
  );
}
