import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { SlotOption } from "@/shared/schemas/clinic";
import type { Picker } from "./visit-picker";
import { toast } from "sonner";

const key = (s: SlotOption) => s.doctorId + s.date + s.time;
function useList(offers = false) {
  return useQuery({
    queryKey: ["waitlist", offers],
    queryFn: () =>
      api<SlotOption[]>("/api/waitlist" + (offers ? "/offers" : "")),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
}
export function WaitButton({
  slot,
  leave = false,
}: {
  slot: SlotOption;
  leave?: boolean;
}) {
  const client = useQueryClient();
  const [review, set] = useState(false);
  const list = useList();
  const change = useMutation({
    mutationFn: () =>
      api("/api/waitlist", {
        method: "POST",
        body: { ...slot, leave, confirm: true },
      }),
    onSuccess: async () => {
      set(false);
      await client.invalidateQueries({ queryKey: ["waitlist"] });
      toast.success(
        leave
          ? "Left waitlist"
          : "Joined waitlist. Check My appointments for offers.",
      );
    },
    onError: () =>
      toast.error(
        "Couldn’t update the waitlist. Check availability and try again.",
      ),
  });
  if (!leave && list.data?.some((s) => key(s) === key(slot)))
    return <span className="hint">On waitlist</span>;
  return review ? (
    <div className="space-y-2 text-sm">
      <p>
        {leave ? "Leave" : "Join"} waitlist for {slot.doctorName} · {slot.label}
        ? This won’t book a visit.
      </p>
      <button
        className="action solid"
        disabled={change.isPending}
        onClick={() => change.mutate()}
      >
        Confirm
      </button>{" "}
      <button
        className="action"
        disabled={change.isPending}
        onClick={() => set(false)}
      >
        Back
      </button>
    </div>
  ) : (
    <button className="action" onClick={() => set(true)}>
      {leave ? "Leave waitlist" : "Join waitlist"}
    </button>
  );
}
export function Offers({ ask }: { ask: (action: Picker) => void }) {
  const list = useList(),
    free = useList(true);
  if (list.isError || free.isError)
    return (
      <p className="hint">Waitlist unavailable. Retrying automatically.</p>
    );
  if (!list.data?.length) return null;
  return (
    <section className="surface p-5">
      <h2 className="heading">Offers for you</h2>
      {list.data.map((s) => (
        <div className="mt-3 space-y-2 text-sm" key={key(s)}>
          <p>
            {s.doctorName} · {s.label}
          </p>
          {free.data?.some((f) => key(s) === key(f)) ? (
            <button
              className="action solid"
              onClick={() =>
                ask({ kind: "BOOK", doctorId: s.doctorId, option: s })
              }
            >
              Book this
            </button>
          ) : (
            <span className="hint">Waiting for availability</span>
          )}{" "}
          <WaitButton slot={s} leave />
        </div>
      ))}
    </section>
  );
}
