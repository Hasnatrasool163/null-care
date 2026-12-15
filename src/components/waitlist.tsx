"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Check, Hourglass } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import type { SlotOption } from "@/shared/schemas/clinic";
import type { Picker } from "./visit-picker";
import { Button } from "./ui/button";
import { LiveDot, Monogram } from "./ui/misc";

const key = (s: SlotOption) => s.doctorId + s.date + s.time;
function useList(offers = false) {
  return useQuery({
    queryKey: ["waitlist", offers],
    queryFn: () => api<SlotOption[]>("/api/waitlist" + (offers ? "/offers" : "")),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
}

/** Join or leave the waitlist for one taken slot. Always asks before changing anything. */
export function WaitButton({ slot, leave = false }: { slot: SlotOption; leave?: boolean }) {
  const client = useQueryClient();
  const [review, set] = useState(false);
  const list = useList();
  const change = useMutation({
    mutationFn: () => api("/api/waitlist", { method: "POST", body: { ...slot, leave, confirm: true } }),
    onSuccess: async () => {
      set(false);
      await client.invalidateQueries({ queryKey: ["waitlist"] });
      toast.success(leave ? "Left the waitlist" : "Joined the waitlist", {
        description: leave ? undefined : "Openings appear under My appointments.",
      });
    },
    onError: () => toast.error("Couldn’t update the waitlist. Check availability and try again."),
  });
  if (!leave && list.data?.some((s) => key(s) === key(slot)))
    return (
      <span className="tag tag-sun">
        <Check size={12} aria-hidden="true" />
        On waitlist
      </span>
    );
  return review ? (
    <div className="bg-muted/60 animate-page-in w-full space-y-2 rounded-lg p-3 text-sm">
      <p>
        {leave ? "Leave" : "Join"} the waitlist for <span className="font-medium">{slot.doctorName}</span> ·{" "}
        <span className="time">{slot.label}</span>? This won’t book a visit.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={leave ? "destructive" : "default"} loading={change.isPending} onClick={() => change.mutate()}>
          {leave ? "Leave waitlist" : "Confirm"}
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

/** Waitlisted slots, with a Book button the moment one frees up. */
export function Offers({ ask }: { ask: (action: Picker) => void }) {
  const list = useList(),
    free = useList(true);
  if (list.isError || free.isError)
    return (
      <p role="status" className="text-muted-foreground flex items-center gap-2 text-xs">
        <Hourglass size={13} aria-hidden="true" />
        Waitlist unavailable right now. Retrying automatically.
      </p>
    );
  if (!list.data?.length) return null;
  const open = list.data.filter((s) => free.data?.some((f) => key(s) === key(f))).length;
  return (
    <section aria-labelledby="waitlist-title" className="surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="waitlist-title" className="font-display text-xl font-medium">
          Your waitlist
        </h2>
        {open ? (
          <span className="tag tag-sun">
            <LiveDot tone="sun" />
            {open} opening{open === 1 ? "" : "s"}
          </span>
        ) : (
          <span className="tag tag-muted">Watching</span>
        )}
      </div>
      <ul className="mt-3 space-y-2">
        {list.data.map((s) => {
          const available = free.data?.some((f) => key(s) === key(f));
          return (
            <li
              key={key(s)}
              className={"rounded-lg border p-3 text-sm " + (available ? "border-sun bg-sun-soft/50" : "")}
            >
              <div className="flex items-center gap-3">
                <Monogram name={s.doctorName} className="size-8 text-xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.doctorName}</p>
                  <p className="time text-muted-foreground text-xs">{s.label}</p>
                </div>
                {!available && <span className="text-muted-foreground text-xs">Waiting</span>}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {available && (
                  <Button size="sm" onClick={() => ask({ kind: "BOOK", doctorId: s.doctorId, option: s })}>
                    Book this
                  </Button>
                )}
                <WaitButton slot={s} leave />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
