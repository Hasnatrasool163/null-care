"use client";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, ListChecks, Search, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import type { Role } from "@/shared/schemas/clinic";
import { useClinic } from "./clinic";

type ManagedEntry = {
  id: string; patientId: string; patientName: string; doctorId: string; doctorName: string;
  date: string; time: string; label: string; status: "ACTIVE" | "OFFERED";
  createdAt: string; offerId: string | null; offerExpiresAt: string | null; queuePosition: number;
};
export function WaitlistAdmin({ role }: { role: Extract<Role, "RECEPTION" | "DOCTOR"> }) {
  const [search, setSearch] = useState("");
  const client = useQueryClient();
  const clinic = useClinic();
  const list = useQuery({
    queryKey: ["managed-waitlist"],
    queryFn: () => api<ManagedEntry[]>("/api/waitlist/manage"),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const refresh = async () => Promise.all([
    client.invalidateQueries({ queryKey: ["managed-waitlist"] }),
    client.invalidateQueries({ queryKey: ["waitlist"] }),
    client.invalidateQueries({ queryKey: ["waitlist-offers"] }),
    client.invalidateQueries({ queryKey: ["notifications"] }),
  ]);
  const action = useMutation({
    mutationFn: (body: { action: "REMOVE"; entryId: string } | { action: "OFFER_NEXT"; doctorId: string; date: string; time: string }) =>
      api("/api/waitlist/manage", { method: "POST", body }),
    onSuccess: refresh,
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn’t update the waitlist."),
  });
  const entries = useMemo(() => list.data ?? [], [list.data]);
  const shown = useMemo(() => entries.filter((e) =>
    `${e.patientName} ${e.doctorName} ${e.date} ${e.time}`.toLowerCase().includes(search.trim().toLowerCase()),
  ), [entries, search]);
  const waiting = entries.filter((e) => e.status === "ACTIVE").length;
  const offered = entries.length - waiting;
  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4 py-3">
        <div><h1 className="font-display text-3xl font-medium">Waitlist</h1><p className="hint mt-1">{role === "RECEPTION" ? "Review requests across the clinic and manage reserved openings." : "Review demand for your own schedule."}</p></div>
        <div className="flex gap-2"><span className="tag">{waiting} waiting</span><span className="tag bg-primary/10 text-primary">{offered} reserved</span></div>
      </header>
      <section className="surface space-y-4 p-4 sm:p-5">
        <label className="relative block"><Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" /><input className="control w-full pl-9" type="search" placeholder="Search patient, doctor, or slot" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        {list.isPending ? <p className="hint py-8 text-center">Loading waitlist…</p> : list.isError ? <div className="hint py-8 text-center">Waitlist is temporarily unavailable. <button className="action ml-2" onClick={() => list.refetch()}>Retry</button></div> : !shown.length ? <div className="py-8 text-center"><ListChecks className="text-muted-foreground mx-auto mb-2 size-7" /><p className="font-medium">{entries.length ? "No requests match this search." : "No active waitlist requests."}</p><p className="hint mt-1">New patient requests will appear here.</p></div> : <div className="divide-y">
          {shown.map((entry) => <article key={entry.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong>{entry.patientName}</strong>{entry.status === "OFFERED" ? <span className="tag bg-success/10 text-success">Offer reserved</span> : <span className="tag">Queue #{entry.queuePosition}</span>}</div><p className="hint mt-1">{entry.doctorName} · {entry.label}</p><p className="text-muted-foreground mt-1 text-xs">Joined {new Date(entry.createdAt).toLocaleString()}{entry.offerExpiresAt ? ` · expires ${new Date(entry.offerExpiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" })} PKT` : ""}</p></div>
            <div className="flex flex-wrap gap-2">
              {entry.status === "ACTIVE" && <button className="action" disabled={action.isPending || !clinic.data} title="Offer this opening to the next eligible patient in queue" onClick={() => action.mutate({ action: "OFFER_NEXT", doctorId: entry.doctorId, date: entry.date, time: entry.time })}><BellRing size={15} /> Offer next</button>}
              <button className="action text-destructive" disabled={action.isPending} onClick={() => { if (window.confirm(`Remove ${entry.patientName} from the waitlist for ${entry.label}?`)) action.mutate({ action: "REMOVE", entryId: entry.id }); }}><X size={15} /> Remove</button>
            </div>
          </article>)}
        </div>}
      </section>
      <p className="hint text-xs">Offers go to one eligible patient at a time, oldest request first, and reserve the opening for 10 minutes. Patients receive updates in the in-app notification center.</p>
    </div>
  );
}
