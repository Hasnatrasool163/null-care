"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowRight, ArrowDown, Check, CircleSlash, Clock, Hourglass, RefreshCw, X } from "lucide-react";
import type { ConfirmationCard } from "@/shared/schemas/clinic";
import { dayParts } from "./clinic";
import { Button } from "./ui/button";
import { Monogram } from "./ui/misc";
import { gsap, reduced, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

const KIND = { BOOK: "New booking", RESCHEDULE: "Move appointment", CANCEL: "Cancellation" } as const;

function Slot({
  label,
  date,
  time,
  tone,
}: {
  label: string;
  date: string;
  time: string;
  tone: "old" | "new" | "gone";
}) {
  const d = dayParts(date);
  return (
    <div
      className={cn(
        "min-w-0 flex-1 rounded-lg border p-3",
        tone === "new" && "border-primary/35 bg-accent text-accent-foreground",
        tone === "old" && "bg-muted/60",
        tone === "gone" && "border-destructive/25 bg-destructive/5",
      )}
    >
      <p className="eyebrow !text-[10px] opacity-80">{label}</p>
      <p className={cn("time mt-1 text-2xl leading-none font-semibold", tone === "gone" && "text-destructive line-through decoration-2")}>
        {time}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug">
        <span className="font-medium">{d.weekday}</span> {d.day} {d.month}
      </p>
    </div>
  );
}

/** Remaining review time, refreshed every second but announced only via the visible text. */
function useCountdown(expiresAt: string) {
  const target = Date.parse(expiresAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (target <= now) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [target, now]);
  const left = Math.max(0, target - now);
  return { left, expired: left === 0, text: `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}` };
}

export function Proposal({
  card,
  active,
  disabled,
  decide,
  recheck,
}: {
  card: ConfirmationCard;
  active: boolean;
  disabled: boolean;
  decide: (yes: boolean) => void;
  recheck?: () => void;
}) {
  const { expired, text, left } = useCountdown(card.expiresAt);
  const cancel = card.kind === "CANCEL";
  const book = card.kind === "BOOK";
  const pending = card.state === "PENDING";
  const live = pending && active && !expired;
  const root = useRef<HTMLElement>(null);
  const firstState = useRef(card.state);

  // Stamp the outcome only when it changes while the patient is watching.
  useGSAP(
    () => {
      if (card.state === firstState.current || reduced()) return;
      gsap.fromTo(
        ".outcome-stamp",
        { scale: 1.8, rotate: -14, autoAlpha: 0 },
        { scale: 1, rotate: -6, autoAlpha: 1, duration: 0.55, ease: "back.out(2.2)" },
      );
      gsap.fromTo(root.current, { y: 0 }, { y: -3, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.inOut" });
    },
    { scope: root, dependencies: [card.state] },
  );

  const outcome: { label: string; text: string; icon: typeof Check; tone: string } | null =
    card.state === "CONFIRMED"
      ? {
          label: book ? "Booked" : cancel ? "Cancelled" : "Moved",
          text: book
            ? "Saved to your appointments."
            : cancel
              ? "This appointment was cancelled."
              : "Your appointment was moved.",
          icon: Check,
          tone: cancel ? "text-destructive border-destructive/50" : "text-success border-success/60",
        }
      : card.state === "DECLINED"
        ? {
            label: "No change",
            text: book ? "Nothing was booked." : "Nothing changed. Your appointment is still booked.",
            icon: CircleSlash,
            tone: "text-muted-foreground border-muted-foreground/40",
          }
        : card.state === "FAILED"
          ? {
              label: "Not completed",
              text: "This change wasn’t saved. See the message below for nearby times.",
              icon: X,
              tone: "text-destructive border-destructive/50",
            }
          : card.state === "EXPIRED" || (pending && active && expired)
            ? {
                label: "Expired",
                text: "This offer expired and nothing changed. Check the time again to get a fresh offer.",
                icon: Hourglass,
                tone: "text-sun-foreground border-sun",
              }
            : pending && !active
              ? {
                  label: "Replaced",
                  text: "Replaced by a newer request. Nothing changed from this card.",
                  icon: RefreshCw,
                  tone: "text-muted-foreground border-muted-foreground/40",
                }
              : null;

  const holdLine = book
    ? "Not booked yet."
    : cancel
      ? "Your appointment is still booked."
      : `Your ${card.old ? dayParts(card.old.date).weekday : "current"} appointment is still booked.`;

  return (
    <section
      ref={root}
      aria-label={`${KIND[card.kind]} with ${card.doctorName}`}
      style={{ ["--notch" as string]: "var(--background)" }}
      className={cn(
        "bg-card shadow-elev-2 relative mt-3 w-full max-w-[30rem] overflow-hidden rounded-xl border text-sm",
        !live && "shadow-none",
      )}
    >
      <div className={cn("h-1", live ? "bg-sun" : card.state === "CONFIRMED" ? (cancel ? "bg-destructive" : "bg-primary") : "bg-border")} />
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5">
        <p className="eyebrow">{KIND[card.kind]}</p>
        {live && (
          <span className={cn("tag tag-sun time", left < 120000 && "tag-danger")} aria-label={`Review within ${text} minutes`}>
            <Clock size={12} aria-hidden="true" />
            {text} to review
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 px-4 pt-3">
        <Monogram name={card.doctorName} className="size-9" />
        <div className="min-w-0">
          <h3 className="leading-tight font-semibold">{card.doctorName}</h3>
          <p className="text-muted-foreground text-xs">{card.speciality}</p>
        </div>
      </div>

      <div className="flex flex-col items-stretch gap-2 px-4 pt-3 pb-4 min-[420px]:flex-row min-[420px]:items-center">
        {card.old && (
          <Slot
            label={cancel ? "Will be cancelled" : "Current"}
            date={card.old.date}
            time={card.old.time}
            tone={cancel ? "gone" : "old"}
          />
        )}
        {card.old && card.new && (
          <>
            <ArrowRight size={18} className="text-muted-foreground hidden shrink-0 min-[420px]:block" aria-hidden="true" />
            <ArrowDown size={16} className="text-muted-foreground mx-auto shrink-0 min-[420px]:hidden" aria-hidden="true" />
          </>
        )}
        {card.new && <Slot label={book ? "Proposed" : "New time"} date={card.new.date} time={card.new.time} tone="new" />}
      </div>

      <div className="perforation" />

      {outcome ? (
        <div className="flex items-center gap-3 px-4 py-3.5" role="status">
          <span
            className={cn(
              "outcome-stamp font-display inline-flex shrink-0 -rotate-6 items-center gap-1 rounded-md border-2 px-2 py-0.5 text-[13px] font-semibold tracking-wide uppercase",
              outcome.tone,
            )}
          >
            <outcome.icon size={13} strokeWidth={3} aria-hidden="true" />
            {outcome.label}
          </span>
          <p className="text-muted-foreground min-w-0 flex-1 text-[13px]">{outcome.text}</p>
          {outcome.label === "Expired" && recheck && (
            <Button size="sm" variant="outline" disabled={disabled} onClick={recheck}>
              Check again
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3 px-4 py-3.5">
          <p className="text-muted-foreground text-[13px]">
            <span className="text-foreground font-medium">{holdLine}</span> Review by{" "}
            <span className="time">
              {new Date(card.expiresAt).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Karachi",
              })}
            </span>{" "}
            PKT. You can also reply “yes” or “haan”.
          </p>
          <div className="flex flex-col gap-2 min-[420px]:flex-row">
            <Button
              variant={cancel ? "destructive" : "default"}
              disabled={disabled}
              onClick={() => decide(true)}
              className="min-[420px]:flex-1"
            >
              <Check size={16} aria-hidden="true" />
              {cancel ? "Yes, cancel appointment" : book ? "Confirm booking" : "Confirm change"}
            </Button>
            <Button variant="outline" disabled={disabled} onClick={() => decide(false)}>
              {book ? "Decline" : "Keep appointment"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
