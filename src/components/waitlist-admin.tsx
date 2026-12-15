"use client";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Hourglass, ListChecks, Search, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import type { Role } from "@/shared/schemas/clinic";
import { Retry, useClinic } from "./clinic";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ui/dialog";
import { LiveDot, Monogram, Skeleton } from "./ui/misc";
import { useReveal } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ManagedEntry = {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  label: string;
  status: "ACTIVE" | "OFFERED";
  createdAt: string;
  offerId: string | null;
  offerExpiresAt: string | null;
  queuePosition: number;
};

const pkt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-GB", { ...o, timeZone: "Asia/Karachi" });

/** Mirrors the list: header, stat pair, search and three request rows. */
function WaitlistSkeleton() {
  return (
    <div role="status" className="surface divide-y">
      <span className="sr-only">Loading waitlist…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-3 w-56 max-w-full rounded-full" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-md" />
            <Skeleton className="h-9 w-24 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function WaitlistAdmin({ role }: { role: Extract<Role, "RECEPTION" | "DOCTOR"> }) {
  const [search, setSearch] = useState("");
  const [removing, setRemoving] = useState<ManagedEntry | null>(null);
  const client = useQueryClient();
  const clinic = useClinic();
  const list = useQuery({
    queryKey: ["managed-waitlist"],
    queryFn: () => api<ManagedEntry[]>("/api/waitlist/manage"),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const refresh = async () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["managed-waitlist"] }),
      client.invalidateQueries({ queryKey: ["waitlist"] }),
      client.invalidateQueries({ queryKey: ["waitlist-offers"] }),
      client.invalidateQueries({ queryKey: ["notifications"] }),
    ]);
  const action = useMutation({
    mutationFn: (
      body:
        | { action: "REMOVE"; entryId: string }
        | { action: "OFFER_NEXT"; doctorId: string; date: string; time: string },
    ) => api("/api/waitlist/manage", { method: "POST", body }),
    onSuccess: async (_d, body) => {
      await refresh();
      setRemoving(null);
      toast.success(body.action === "REMOVE" ? "Request removed" : "Opening offered to the next patient", {
        description:
          body.action === "REMOVE"
            ? "The patient has been notified."
            : "It is held for them for 10 minutes.",
      });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn’t update the waitlist."),
  });
  const entries = useMemo(() => list.data ?? [], [list.data]);
  const shown = useMemo(
    () =>
      entries.filter((e) =>
        `${e.patientName} ${e.doctorName} ${e.date} ${e.time}`.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [entries, search],
  );
  const waiting = entries.filter((e) => e.status === "ACTIVE").length;
  const offered = entries.length - waiting;
  const scope = useRef<HTMLDivElement>(null);
  useReveal(scope, [list.isSuccess]);

  return (
    <div ref={scope} className="space-y-6 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div>
          <p className="eyebrow">{role === "RECEPTION" ? "Reception desk" : "Doctor’s schedule"}</p>
          <h1 className="font-display mt-1 text-4xl leading-none font-medium">Waitlist</h1>
          <p className="text-muted-foreground mt-2 flex items-center gap-2 text-sm">
            <LiveDot />
            {role === "RECEPTION"
              ? "Requests across the clinic · refreshes every 15s"
              : "Demand for your own slots · refreshes every 15s"}
          </p>
        </div>
      </header>

      <div data-reveal className="grid grid-cols-2 overflow-hidden rounded-xl border sm:max-w-md">
        <div className="bg-card p-4">
          <p className="eyebrow">Waiting</p>
          <p className="time mt-1 text-3xl font-semibold">{list.data ? waiting : "–"}</p>
          <p className="text-muted-foreground text-xs">In queue, oldest first</p>
        </div>
        <div className="bg-sun-soft/60 border-l p-4">
          <p className="eyebrow">Reserved</p>
          <p className="time mt-1 text-3xl font-semibold">{list.data ? offered : "–"}</p>
          <p className="text-muted-foreground text-xs">Held 10 min for a patient</p>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden="true" />
        <input
          className="control w-full pl-9"
          type="search"
          aria-label="Search waitlist"
          placeholder="Search patient, doctor or slot"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {list.isPending ? (
        <WaitlistSkeleton />
      ) : list.isError ? (
        <Retry what="the waitlist" retry={() => list.refetch()} />
      ) : !shown.length ? (
        <div className="bg-card/60 rounded-xl border border-dashed p-10 text-center">
          <span className="bg-accent text-accent-foreground mx-auto grid size-11 place-items-center rounded-full">
            <ListChecks size={20} aria-hidden="true" />
          </span>
          <p className="mt-3 font-medium">{entries.length ? "No requests match this search." : "No active waitlist requests."}</p>
          <p className="text-muted-foreground mt-1 text-sm">
            {entries.length ? "Try a patient or doctor name." : "When a patient queues for a taken slot, it appears here."}
          </p>
          {!!entries.length && (
            <Button className="mt-4" variant="outline" size="sm" onClick={() => setSearch("")}>
              Show all requests
            </Button>
          )}
        </div>
      ) : (
        <ul className="surface divide-y overflow-hidden">
          {shown.map((entry) => {
            const reserved = entry.status === "OFFERED";
            return (
              <li
                key={entry.id}
                className={cn(
                  "animate-page-in flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5",
                  reserved && "bg-sun-soft/40",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Monogram name={entry.patientName} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{entry.patientName}</p>
                      {reserved ? (
                        <span className="tag tag-sun">
                          <Hourglass size={12} aria-hidden="true" />
                          Reserved
                          {entry.offerExpiresAt && (
                            <span className="time">· until {pkt(entry.offerExpiresAt, { hour: "2-digit", minute: "2-digit" })}</span>
                          )}
                        </span>
                      ) : (
                        <span className="tag tag-muted time">#{entry.queuePosition} in queue</span>
                      )}
                    </div>
                    <p className="text-muted-foreground mt-0.5 text-sm">
                      {entry.doctorName} · <span className="time text-foreground">{entry.label}</span>
                    </p>
                    <p className="text-muted-foreground text-xs">
                      Joined {pkt(entry.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} PKT
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  {entry.status === "ACTIVE" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={action.isPending || !clinic.data}
                      tooltip="Offer this opening to the next eligible patient in the queue"
                      onClick={() =>
                        action.mutate({ action: "OFFER_NEXT", doctorId: entry.doctorId, date: entry.date, time: entry.time })
                      }
                    >
                      <BellRing size={14} aria-hidden="true" />
                      Offer next
                    </Button>
                  )}
                  {role === "RECEPTION" && (
                    <Button
                      size="sm"
                      variant="destructive-outline"
                      disabled={action.isPending}
                      onClick={() => setRemoving(entry)}
                    >
                      <X size={14} aria-hidden="true" />
                      Remove
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-muted-foreground max-w-2xl text-xs">
        Offers go to one eligible patient at a time, oldest request first, and hold the opening for 10 minutes.
        Patients get updates in the in-app notification centre.
      </p>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(v) => !v && setRemoving(null)}
        title="Remove this request?"
        description={
          removing
            ? `${removing.patientName} will leave the queue for ${removing.doctorName} · ${removing.label} and be notified. Their appointments are not affected.`
            : ""
        }
        confirmLabel="Remove request"
        pendingLabel="Removing…"
        pending={action.isPending}
        danger
        onConfirm={() => removing && action.mutate({ action: "REMOVE", entryId: removing.id })}
      />
    </div>
  );
}
