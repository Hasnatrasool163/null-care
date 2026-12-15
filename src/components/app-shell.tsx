"use client";
import { useState, useEffect } from "react";
import { LogOut, WifiOff, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Navigation } from "./navigation";
import { ClinicDate } from "./clinic";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ui/dialog";
import { Monogram } from "./ui/misc";
import { api, ApiClientError } from "@/lib/api-client";
import { unsavedWork, useBeforeUnloadGuard } from "@/lib/unsaved";
import { ROLE_LABEL, type SessionUser } from "@/shared/schemas/auth";
import { NotificationCenter } from "./notification-center";

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const [expired, setExpired] = useState(false);
  useBeforeUnloadGuard();
  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("shifacare-session") : null;
    if (channel) channel.onmessage = () => setExpired(true);
    async function validate() {
      if (document.hidden || !navigator.onLine) return;
      try {
        const current = await api<SessionUser>("/api/auth/me");
        if (current.id !== user.id || current.role !== user.role) setExpired(true);
      } catch (e) {
        if (e instanceof ApiClientError && e.status === 401) setExpired(true);
      }
    }
    const timer = setInterval(validate, 60000);
    window.addEventListener("pageshow", validate);
    document.addEventListener("visibilitychange", validate);
    return () => {
      clearInterval(timer);
      channel?.close();
      window.removeEventListener("pageshow", validate);
      document.removeEventListener("visibilitychange", validate);
    };
  }, [user.id, user.role]);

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
    setBusy(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("shifacare-session");
        channel.postMessage("logout");
        channel.close();
      }
      location.replace("/login");
    } catch {
      toast.error("Couldn’t log out. Check your connection and try again.");
      setBusy(false);
      setAsking(null);
    }
  }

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

  const first = user.name.split(" ")[0];
  return (
    <Navigation
      role={user.role}
      status={<ClinicDate />}
      account={
        <>
          <ThemeToggle />
          <NotificationCenter role={user.role} />
          <div className="flex min-w-0 items-center gap-2.5">
            <Monogram name={user.name} className="bg-ink text-background hidden size-9 sm:grid" />
            <div className="hidden min-w-0 leading-tight sm:block">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="text-muted-foreground text-xs">{ROLE_LABEL[user.role]}</p>
            </div>
          </div>
          <Button
            variant="outline"
            className="px-3"
            loading={busy && !asking}
            aria-label="Log out"
            tooltip={false}
            onClick={requestLogout}
          >
            {!busy && <LogOut size={16} aria-hidden="true" />}
            <span className="hidden sm:inline">Log out</span>
          </Button>
          <ConfirmDialog
            open={!!asking}
            onOpenChange={(v) => !v && setAsking(null)}
            title={`Log out, ${first}?`}
            description={`You have unsent work: ${asking?.join(", ")}. It will be lost if you log out now.`}
            confirmLabel="Log out anyway"
            pendingLabel="Logging out…"
            cancelLabel="Stay signed in"
            pending={busy}
            danger
            onConfirm={() => void logout()}
          />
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
    </Navigation>
  );
}
