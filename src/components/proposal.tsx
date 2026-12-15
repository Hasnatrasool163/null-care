"use client";
import { useState, useEffect } from "react";
import type { ConfirmationCard } from "@/shared/schemas/clinic";
import { longDate } from "./clinic";
export function Proposal({
  card,
  active,
  disabled,
  decide,
}: {
  card: ConfirmationCard;
  active: boolean;
  disabled: boolean;
  decide: (yes: boolean) => void;
}) {
  const [expired, setExpired] = useState(
    () => Date.parse(card.expiresAt) <= Date.now(),
  );
  useEffect(() => {
    const timer = setTimeout(
      () => setExpired(true),
      Math.max(0, Date.parse(card.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [card.expiresAt]);
  const cancel = card.kind === "CANCEL",
    book = card.kind === "BOOK";
  const status =
    card.state === "PENDING"
      ? !active
        ? "Previous request"
        : expired
          ? "Expired · Please ask again."
          : ""
      : {
          CONFIRMED: "Confirmed",
          DECLINED: "Declined · Nothing changed",
          FAILED: "Not completed",
          EXPIRED: "Expired · Please ask again.",
        }[card.state];
  return (
    <section className="surface mt-3 space-y-3 p-4 text-sm">
      <h3 className="font-semibold">
        {card.doctorName} · {card.speciality}
      </h3>
      {card.old && (
        <p>
          <span className="hint block">Original visit</span>
          {longDate(card.old.date)} at {card.old.time}
        </p>
      )}
      {card.new && (
        <p className="bg-accent text-accent-foreground rounded-lg p-3 font-medium">
          <span className="block text-xs">Proposed visit</span>
          {longDate(card.new.date)} at {card.new.time}
        </p>
      )}
      {status ? (
        <span className="tag">{status}</span>
      ) : (
        <>
          <p className="hint">
            {book
              ? "This time isn’t reserved yet."
              : cancel
                ? "Confirm to release this appointment."
                : "Your original visit stays booked until you confirm."}{" "}
            Review by{" "}
            {new Date(card.expiresAt).toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Karachi",
            })}{" "}
            PKT.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              className={cancel ? "action danger" : "action solid"}
              disabled={disabled}
              onClick={() => decide(true)}
            >
              {cancel
                ? "Yes, cancel appointment"
                : book
                  ? "Confirm booking"
                  : "Confirm change"}
            </button>
            <button
              className="action"
              disabled={disabled}
              onClick={() => decide(false)}
            >
              {book ? "Decline" : "Keep appointment"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
