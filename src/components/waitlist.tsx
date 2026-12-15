"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { SlotOption, WaitlistEntry, WaitlistOffer } from "@/shared/schemas/clinic";
import type { Picker } from "./visit-picker";
import { toast } from "sonner";
import { BellRing, Check, Clock3, ListChecks, X } from "lucide-react";

const key = (s: SlotOption) => s.doctorId + s.date + s.time;
function useList() {
  return useQuery({
    queryKey: ["waitlist"],
    queryFn: () => api<WaitlistEntry[]>("/api/waitlist"),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
}
function useOffers() {
  return useQuery({
    queryKey: ["waitlist-offers"],
    queryFn: () => api<WaitlistOffer[]>("/api/waitlist/offers"),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
}
function useWaitlistMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ slot, leave }: { slot: SlotOption; leave: boolean }) =>
      api("/api/waitlist", { method: "POST", body: { ...slot, leave, confirm: true } }),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["waitlist"] }),
        client.invalidateQueries({ queryKey: ["waitlist-offers"] }),
        client.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      toast.success(vars.leave ? "Waitlist request removed" : "You joined the waitlist");
    },
    onError: () => toast.error("Couldn’t update the waitlist. Check availability and try again."),
  });
}

export function WaitButton({ slot, leave = false }: { slot: SlotOption; leave?: boolean }) {
  const [review, set] = useState(false);
  const list = useList();
  const change = useWaitlistMutation();
  if (!leave && list.data?.some((s) => key(s) === key(slot)))
    return <span className="hint">On waitlist · manage in My appointments</span>;
  return review ? (
    <div className="space-y-2 text-sm">
      <p>{leave ? "Remove your request for" : "Join the queue for"} {slot.doctorName} · {slot.label}? {leave ? "You can rejoin while the slot remains booked." : "This does not book a visit; openings are reserved in queue order and sent as in-app notifications."}</p>
      <button className="action solid" disabled={change.isPending} onClick={() => change.mutate({ slot, leave })}>{change.isPending ? "Saving…" : "Confirm"}</button>{" "}
      <button className="action" disabled={change.isPending} onClick={() => set(false)}>Back</button>
    </div>
  ) : <button className="action" onClick={() => set(true)}>{leave ? "Leave waitlist" : "Join waitlist"}</button>;
}

export function WaitlistPanel({ ask }: { ask: (action: Picker) => void }) {
  const list = useList();
  const offers = useOffers();
  const client = useQueryClient();
  const mutation = useWaitlistMutation();
  const decline = useMutation({
    mutationFn: (id: string) => api(`/api/waitlist/offers/${id}`, { method: "POST", body: { action: "DECLINE" } }),
    onSuccess: async () => {
      await Promise.all([client.invalidateQueries({ queryKey: ["waitlist"] }), client.invalidateQueries({ queryKey: ["waitlist-offers"] }), client.invalidateQueries({ queryKey: ["notifications"] })]);
      toast.success("Offer declined. Your request stays active.");
    },
    onError: () => toast.error("This offer is no longer active. Refresh your waitlist."),
  });
  if (list.isError || offers.isError)
    return <section className="surface p-5"><h2 className="heading">Waitlist</h2><p className="hint mt-3">Waitlist updates are temporarily unavailable. Retrying automatically.</p></section>;
  const entries = list.data ?? [];
  const availableOffers = offers.data ?? [];
  if (!entries.length && !availableOffers.length) return null;
  return (
    <section id="waitlist" className="surface space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="heading lineup"><ListChecks size={19} className="text-primary" /> Your waitlist</h2><p className="hint mt-1">Offers and status updates arrive in the bell notification center.</p></div>
        <span className="tag">{entries.length} active request{entries.length === 1 ? "" : "s"}</span>
      </div>
      <ol className="grid gap-2 rounded-xl bg-accent/45 p-4 text-sm sm:grid-cols-3">
        <li className="lineup"><Check size={16} className="text-success" /> Request is active</li>
        <li className="lineup"><BellRing size={16} className="text-primary" /> Opening is reserved for you</li>
        <li className="lineup"><Clock3 size={16} className="text-primary" /> Accept and confirm within 10 minutes</li>
      </ol>
      {!!availableOffers.length && <div className="space-y-3">
        <h3 className="font-semibold">Reserved offers</h3>
        {availableOffers.map((offer) => <article key={offer.id} className="border-primary/30 bg-accent/30 rounded-xl border p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><strong>{offer.doctorName}</strong><p className="hint">{offer.label} · held until {new Date(offer.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" })} PKT</p></div><span className="tag">Reserved for you</span></div>
          <p className="hint mt-2">Accepting opens the usual appointment confirmation. The slot stays reserved while you review it.</p>
          <div className="mt-3 flex flex-wrap gap-2"><button className="action solid" onClick={() => ask({ kind: "BOOK", doctorId: offer.doctorId, option: offer, waitlistOfferId: offer.id })}>Review and accept</button><button className="action" disabled={decline.isPending} onClick={() => decline.mutate(offer.id)}><X size={15} /> Decline</button></div>
        </article>)}
      </div>}
      <div className="space-y-2">
        <h3 className="font-semibold">Active requests</h3>
        {entries.map((entry) => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm">
          <div><strong>{entry.doctorName}</strong><p className="hint">{entry.label}</p></div>
          <div className="flex items-center gap-2">{entry.status === "OFFERED" ? <span className="tag bg-success/10 text-success">Offer reserved</span> : <span className="tag">Waiting in queue</span>}<button className="action" disabled={mutation.isPending} onClick={() => mutation.mutate({ slot: entry, leave: true })}>Remove</button></div>
        </div>)}
      </div>
      <p className="hint text-xs">Requests are handled oldest first for each exact doctor and time. An offer holds the slot for 10 minutes; declining or missing it keeps your request active for another opening.</p>
    </section>
  );
}
