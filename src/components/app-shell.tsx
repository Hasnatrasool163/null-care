"use client";
import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { WifiOff, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Navigation } from "./navigation";
import { ClinicDate } from "./clinic";
import { ThemeToggle } from "./theme-toggle";
import { NotificationCenter } from "./notification-center";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ui/dialog";
import { api, ApiClientError } from "@/lib/api-client";
import { unsavedWork, useBeforeUnloadGuard } from "@/lib/unsaved";
import type { SessionUser } from "@/shared/schemas/auth";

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
  useBeforeUnloadGuard();

  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("shifacare-session") : null;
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
    const onPageShow = (e: PageTransitionEvent) => void validate(e.persisted);
    const onVisibility = () => void validate();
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
  const [asking, setAsking] = useState<string[] | null>(null);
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
      toast.error("Couldn’t log out. Check your connection and try again.");
      setBusy(false);
      setAsking(null);
    }
  }

  /** Log out straight away, unless something unsent would be lost: then ask first. */
  function requestLogout() {
    const pending = unsavedWork();
    if (pending.length) setAsking(pending);
    else void logout();
  }

  if (expired)
    return (
      <main className="paper-grid grid min-h-dvh place-items-center p-5">
        <section className="surface shadow-elev-3 w-full max-w-sm space-y-4 p-7 text-center" role="alert">
          <span className="bg-sun-soft text-sun-foreground mx-auto grid size-12 place-items-center rounded-full">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <h1 className="font-display text-2xl font-medium">Your session has changed</h1>
          <p className="hint">
            You signed in or out in another tab, or your session ended. Sign in again to continue.
            Nothing was changed.
          </p>
          <Button className="w-full" onClick={() => location.replace("/login")}>
            Return to sign in
          </Button>
        </section>
      </main>
    );

  return (
    <Navigation
      user={user}
      onLogout={requestLogout}
      loggingOut={busy}
      headerMeta={<ClinicDate />}
      headerActions={
        <>
          <NotificationCenter role={user.role} />
          <ThemeToggle />
        </>
      }
    >
      {offline && (
        <div
          role="alert"
          className="bg-sun-soft text-sun-foreground flex items-center justify-center gap-2 px-3 py-2 text-center text-sm font-medium"
        >
          <WifiOff size={16} aria-hidden="true" /> You’re offline. What you see may be out of date, and
          changes can’t be saved until you reconnect.
        </div>
      )}
      <main className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        {children}
      </main>
      <ConfirmDialog
        open={!!asking}
        onOpenChange={(v) => !v && setAsking(null)}
        title={`Log out, ${user.name.split(" ")[0]}?`}
        description={`You have unsent work: ${asking?.join(", ")}. It will be lost if you log out now.`}
        confirmLabel="Log out anyway"
        pendingLabel="Logging out…"
        cancelLabel="Stay signed in"
        pending={busy}
        danger
        onConfirm={() => void logout()}
      />
    </Navigation>
  );
}
