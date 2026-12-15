"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, Check, Hourglass, X } from "lucide-react";
import { api } from "@/lib/api-client";
import type { SlotOption, WaitlistEntry, WaitlistOffer } from "@/shared/schemas/clinic";
import type { Picker } from "./visit-picker";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ui/dialog";
import { LiveDot, Monogram } from "./ui/misc";
import { cn } from "@/lib/utils";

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
      toast.success(vars.leave ? "Waitlist request removed" : "You joined the waitlist", {
        description: vars.leave ? undefined : "If it frees up, it’s held for you and you’ll get a notification.",
      });
    },
    onError: () => toast.error("Couldn’t update the waitlist. Check availability and try again."),
  });
}
const pktTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });

/** Join or leave the queue for one taken slot. Always asks before changing anything. */
export function WaitButton({ slot, leave = false }: { slot: SlotOption; leave?: boolean }) {
  const [review, set] = useState(false);
  const list = useList();
  const change = useWaitlistMutation();
  if (!leave && list.data?.some((s) => key(s) === key(slot)))
    return (
      <span className="tag tag-sun">
        <Check size={12} aria-hidden="true" />
        On waitlist · see My appointments
      </span>
    );
  return review ? (
    <div className="bg-muted/60 animate-page-in w-full space-y-2 rounded-lg p-3 text-sm">
      <p>
        {leave ? "Remove your request for" : "Join the queue for"}{" "}
        <span className="font-medium">{slot.doctorName}</span> · <span className="time">{slot.label}</span>?{" "}
        <span className="text-muted-foreground">
          {leave
            ? "You can rejoin while the slot is still booked."
            : "This doesn’t book a visit. Openings are offered in queue order and arrive as notifications."}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={leave ? "destructive" : "default"}
          loading={change.isPending}
          onClick={() => change.mutate({ slot, leave }, { onSuccess: () => set(false) })}
        >
          {change.isPending ? "Saving…" : leave ? "Leave waitlist" : "Join queue"}
        </Button>
        <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => set(false)}>
          Back
        </Button>
      </div>
    </div>
  ) : (
    <Button size="sm" variant={leave ? "ghost" : "outline"} onClick={() => set(true)}>
      {!leave && <BellRing size={14} aria-hidden="true" />}
      {leave ? "Leave waitlist" : "Join waitlist"}
    </Button>
  );
}

/** Patient's waitlist: reserved offers first (with a hold timer), then queued requests. */
export function WaitlistPanel({ ask }: { ask: (action: Picker) => void }) {
  const list = useList();
  const offers = useOffers();
  const client = useQueryClient();
  const mutation = useWaitlistMutation();
  const [removing, setRemoving] = useState<WaitlistEntry | null>(null);
  const [declining, setDeclining] = useState<WaitlistOffer | null>(null);
  const decline = useMutation({
    mutationFn: (id: string) => api(`/api/waitlist/offers/${id}`, { method: "POST", body: { action: "DECLINE" } }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["waitlist"] }),
        client.invalidateQueries({ queryKey: ["waitlist-offers"] }),
        client.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
      setDeclining(null);
      toast.success("Offer declined", { description: "Your request stays in the queue for another opening." });
    },
    onError: () => toast.error("This offer is no longer active. Refresh your waitlist."),
  });

  if (list.isError || offers.isError)
    return (
      <p role="status" className="text-muted-foreground flex items-center gap-2 text-xs">
        <Hourglass size={13} aria-hidden="true" />
        Waitlist updates are temporarily unavailable. Retrying automatically.
      </p>
    );
  const entries = list.data ?? [];
  const reserved = offers.data ?? [];
  if (!entries.length && !reserved.length) return null;

  return (
    <section id="waitlist" aria-labelledby="waitlist-title" className="surface scroll-mt-4 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="waitlist-title" className="font-display text-xl font-medium">
          Your waitlist
        </h2>
        {reserved.length ? (
          <span className="tag tag-sun">
            <LiveDot tone="sun" />
            {reserved.length} held for you
          </span>
        ) : (
          <span className="tag tag-muted">
            {entries.length} in queue
          </span>
        )}
      </div>

      {!!reserved.length && (
        <ul className="mt-3 space-y-2">
          {reserved.map((offer) => (
            <li key={offer.id} className="border-sun bg-sun-soft/50 animate-page-in rounded-lg border p-3 text-sm">
              <div className="flex items-center gap-3">
                <Monogram name={offer.doctorName} className="bg-card size-9 text-xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{offer.doctorName}</p>
                  <p className="time text-xs">{offer.label}</p>
                </div>
                <span className="tag tag-sun time shrink-0">
                  <Hourglass size={12} aria-hidden="true" />
                  until {pktTime(offer.expiresAt)}
                </span>
              </div>
              <p className="text-muted-foreground mt-2 text-xs">
                This opening is held for you. Accepting shows the usual confirmation before anything is booked.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => ask({ kind: "BOOK", doctorId: offer.doctorId, option: offer, waitlistOfferId: offer.id })}
                >
                  Review and accept
                </Button>
                <Button size="sm" variant="outline" disabled={decline.isPending} onClick={() => setDeclining(offer)}>
                  <X size={14} aria-hidden="true" />
                  Decline
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!!entries.length && (
        <ul className={cn("space-y-2", reserved.length ? "mt-4" : "mt-3")}>
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
              <Monogram name={entry.doctorName} className="size-8 text-xs" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{entry.doctorName}</p>
                <p className="time text-muted-foreground text-xs">{entry.label}</p>
              </div>
              {entry.status === "OFFERED" ? (
                <span className="tag bg-success/12 text-success shrink-0">Held</span>
              ) : (
                <span className="text-muted-foreground shrink-0 text-xs">Waiting</span>
              )}
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Remove request for ${entry.doctorName} ${entry.label}`}
                disabled={mutation.isPending}
                onClick={() => setRemoving(entry)}
              >
                <X size={14} />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-muted-foreground mt-3 text-xs">
        Requests are handled oldest first for each exact doctor and time. An offer holds the slot for 10 minutes;
        declining or missing it keeps your request for the next opening.
      </p>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(v) => !v && setRemoving(null)}
        title="Leave this waitlist?"
        description={removing ? `You’ll stop waiting for ${removing.doctorName} · ${removing.label}. You can rejoin while it’s still booked.` : ""}
        confirmLabel="Leave waitlist"
        pendingLabel="Removing…"
        pending={mutation.isPending}
        danger
        onConfirm={() =>
          removing && mutation.mutate({ slot: removing, leave: true }, { onSuccess: () => setRemoving(null) })
        }
      />
      <ConfirmDialog
        open={!!declining}
        onOpenChange={(v) => !v && setDeclining(null)}
        title="Decline this opening?"
        description={
          declining
            ? `${declining.doctorName} · ${declining.label} goes to the next patient. You stay in the queue for another opening.`
            : ""
        }
        confirmLabel="Decline offer"
        cancelLabel="Keep it"
        pendingLabel="Declining…"
        pending={decline.isPending}
        onConfirm={() => declining && decline.mutate(declining.id)}
      />
    </section>
  );
}
