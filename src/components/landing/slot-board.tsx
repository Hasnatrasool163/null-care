"use client";
import { useRef } from "react";
import { Check } from "lucide-react";
import { gsap, reduced, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The signature hero piece: one week of Dr. Nadia's 30-minute slots.
 * The story it animates is the product in miniature — "Parson busy hoon,
 * Friday kar do" — Thursday 11:00 lifts off the grid and lands on Friday 11:00,
 * then the appointment ticket drops in. Server-rendered in its final state, so
 * reduced-motion and no-JS visitors see the finished week.
 */
const DAYS = [
  ["Mon", 14],
  ["Tue", 15],
  ["Wed", 16],
  ["Thu", 17],
  ["Fri", 18],
] as const;
const TIMES = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"];
const TAKEN = new Set(["1-11:30", "2-10:30", "2-12:00", "3-12:30", "4-10:00"]);
const FROM = "3-11:00";
const TO = "4-11:00";
const TODAY = 1;

export function SlotBoard({
  tone = "paper",
  compact = false,
  className,
}: {
  tone?: "paper" | "deep";
  compact?: boolean;
  className?: string;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const ink = tone === "deep";

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      gsap.set(root, { autoAlpha: 1 });
      if (reduced()) return;
      const q = gsap.utils.selector(root);
      const grid = root.querySelector<HTMLElement>("[data-grid]");
      const from = root.querySelector<HTMLElement>("[data-from]");
      const to = root.querySelector<HTMLElement>("[data-to]");
      const chip = root.querySelector<HTMLElement>("[data-chip]");
      const caption = root.querySelector<HTMLElement>("[data-caption]");
      if (!grid || !from || !to || !chip) return;
      const box = grid.getBoundingClientRect();
      const a = from.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const finalCaption = caption?.textContent ?? "";
      const say = (t: string) => () => {
        if (caption) caption.textContent = t;
      };

      gsap.set(chip, {
        left: a.left - box.left,
        top: a.top - box.top,
        width: a.width,
        height: a.height,
        autoAlpha: 0,
      });
      const tl = gsap.timeline({ delay: 0.25, defaults: { ease: "power3.out" } });
      tl.set(q("[data-to-fill]"), { autoAlpha: 0 }, 0)
        .call(say("Opening Dr. Nadia’s week…"), [], 0)
        .from(q("[data-day]"), { autoAlpha: 0, y: -6, duration: 0.4, stagger: 0.05 }, 0)
        .from(
          q("[data-cell]"),
          {
            autoAlpha: 0,
            scale: 0.6,
            duration: 0.45,
            stagger: { each: 0.018, grid: [TIMES.length, DAYS.length], from: "start" },
          },
          0.1,
        )
        .from(q("[data-fill]"), { scaleX: 0, duration: 0.35, stagger: 0.05 }, "-=0.25")
        .set(chip, { autoAlpha: 1 })
        .from(chip, { scale: 0.4, duration: 0.35, ease: "back.out(2)" })
        .call(say("“Parson busy hoon, Friday kar do”"))
        .to({}, { duration: 0.7 })
        .call(say("Checking Friday 18 December at 11:00…"))
        .to(chip, { y: -10, scale: 1.12, duration: 0.25, ease: "power2.out" })
        .to(chip, {
          x: b.left - a.left,
          y: b.top - a.top,
          scale: 1,
          duration: 0.85,
          ease: "power2.inOut",
        })
        .set(q("[data-to-fill]"), { autoAlpha: 1 })
        .set(chip, { autoAlpha: 0 })
        .from(q("[data-to-check]"), { scale: 0, rotate: -30, duration: 0.4, ease: "back.out(2.4)" })
        .call(say(finalCaption))
        .from(
          q("[data-ticket]"),
          { autoAlpha: 0, y: -28, rotate: -9, duration: 0.8, ease: "back.out(1.5)" },
          "-=0.2",
        );
    },
    { scope },
  );

  const cellBase = compact ? "h-6 sm:h-7" : "h-8 sm:h-10";
  return (
    <div ref={scope} data-reveal className={cn("relative", className)}>
      <p className="sr-only">
        Example: an appointment with Dr. Nadia Rehman moves from Thursday 17
        December at 11:00 to Friday 18 December at 11:00 after the patient
        confirms.
      </p>
      <div
        aria-hidden="true"
        className={cn(
          "rounded-2xl border p-3 sm:p-4",
          ink ? "border-deep-foreground/10 bg-deep-foreground/[0.04]" : "bg-card shadow-elev-2",
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={cn("eyebrow", ink && "text-deep-foreground/55")}>Dr. Nadia Rehman</p>
            <p className={cn("text-sm font-medium", ink ? "text-deep-foreground" : "text-foreground")}>
              Week of 14 December
            </p>
          </div>
          <span
            className={cn(
              "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium",
              ink ? "bg-deep-foreground/10 text-deep-foreground/80" : "tag-sun",
            )}
          >
            <span className="bg-sun size-1.5 rounded-full" />
            30-min slots
          </span>
        </div>
        <div
          data-grid
          className="relative grid grid-cols-[2.6rem_repeat(5,minmax(0,1fr))] gap-1 sm:grid-cols-[3rem_repeat(5,minmax(0,1fr))] sm:gap-1.5"
        >
          <span />
          {DAYS.map(([d, n], i) => (
            <span
              key={d}
              data-day
              className={cn(
                "pb-1 text-center text-[11px] leading-tight",
                ink ? "text-deep-foreground/60" : "text-muted-foreground",
                i === TODAY && (ink ? "text-deep-foreground" : "text-foreground font-semibold"),
              )}
            >
              {d}
              <span className="time block text-[10px] opacity-80">
                {i === TODAY ? "today" : n}
              </span>
            </span>
          ))}
          {TIMES.map((t) => (
            <Row key={t}>
              <span
                className={cn(
                  "time flex items-center text-[10px] sm:text-[11px]",
                  ink ? "text-deep-foreground/50" : "text-muted-foreground",
                )}
              >
                {t}
              </span>
              {DAYS.map((_, di) => {
                const id = `${di}-${t}`;
                const past = di === 0;
                const taken = TAKEN.has(id);
                const isFrom = id === FROM;
                const isTo = id === TO;
                return (
                  <span
                    key={id}
                    data-cell
                    data-from={isFrom || undefined}
                    data-to={isTo || undefined}
                    className={cn(
                      "relative block overflow-hidden rounded-[6px] border",
                      cellBase,
                      ink ? "border-deep-foreground/10 bg-deep-foreground/[0.03]" : "border-border bg-background/60",
                      isFrom &&
                        (ink
                          ? "border-dashed border-sun/70"
                          : "border-primary/50 border-dashed"),
                    )}
                    style={
                      past
                        ? {
                            backgroundImage: `repeating-linear-gradient(135deg, ${
                              ink ? "color-mix(in srgb, var(--deep-foreground) 8%, transparent)" : "color-mix(in srgb, var(--foreground) 8%, transparent)"
                            } 0 2px, transparent 2px 7px)`,
                          }
                        : undefined
                    }
                  >
                    {taken && (
                      <span
                        data-fill
                        className={cn(
                          "absolute inset-0 origin-left",
                          ink ? "bg-deep-foreground/20" : "bg-foreground/14",
                        )}
                      />
                    )}
                    {isTo && (
                      <span
                        data-to-fill
                        className={cn(
                          "absolute inset-0 grid place-items-center",
                          ink ? "bg-sun text-deep" : "bg-primary text-primary-foreground",
                        )}
                      >
                        <Check data-to-check className="size-3.5 sm:size-4" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                );
              })}
            </Row>
          ))}
          <span
            data-chip
            className={cn(
              "pointer-events-none invisible absolute rounded-[6px] shadow-elev-2",
              ink ? "bg-sun" : "bg-primary",
            )}
          />
        </div>
        <div
          className={cn(
            "mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]",
            ink ? "text-deep-foreground/55" : "text-muted-foreground",
          )}
        >
          <Legend swatch={ink ? "bg-sun" : "bg-primary"}>Your visit</Legend>
          <Legend swatch={ink ? "bg-deep-foreground/20" : "bg-foreground/14"}>Booked</Legend>
          <Legend swatch={cn("border", ink ? "border-deep-foreground/20" : "border-input")}>Free</Legend>
        </div>
      </div>

      <p
        aria-hidden="true"
        className={cn(
          "mt-3 flex min-h-5 items-center gap-2 text-xs",
          ink ? "text-deep-foreground/70" : "text-muted-foreground",
        )}
      >
        <span className="bg-sun size-1.5 shrink-0 rounded-full" />
        <span data-caption>Moved to Friday. Nothing else changed.</span>
      </p>

      {!compact && <MovedTicket />}
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function Legend({ swatch, children }: { swatch: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2.5 rounded-[3px]", swatch)} />
      {children}
    </span>
  );
}

/** Ticket-stub appointment: the receipt a patient keeps. */
export function Perforation({ notch = "var(--background)" }: { notch?: string }) {
  return (
    <div aria-hidden="true" className="relative">
      <div className="mx-4 border-t-[1.5px] border-dashed" />
      <span
        className="absolute top-1/2 -left-[9px] size-[18px] -translate-y-1/2 rounded-full border-r"
        style={{ background: notch }}
      />
      <span
        className="absolute top-1/2 -right-[9px] size-[18px] -translate-y-1/2 rounded-full border-l"
        style={{ background: notch }}
      />
    </div>
  );
}

function MovedTicket() {
  return (
    <div
      data-ticket
      aria-hidden="true"
      className="bg-card shadow-elev-3 relative mt-4 ml-auto w-[min(100%,300px)] rotate-[-2deg] rounded-xl border sm:-mt-10 sm:mr-[-0.5rem]"
    >
      <div className="flex items-start justify-between gap-3 p-4 pb-3">
        <div className="min-w-0">
          <p className="eyebrow">Appointment moved</p>
          <p className="font-display mt-1 text-lg leading-tight font-medium">
            Dr. Nadia Rehman
          </p>
          <p className="text-muted-foreground text-xs">General Physician</p>
        </div>
        <span className="tag">
          <Check className="size-3" strokeWidth={3} />
          Confirmed
        </span>
      </div>
      <Perforation />
      <div className="flex items-end justify-between gap-3 p-4 pt-3">
        <div>
          <p className="text-muted-foreground text-xs">Fri 18 Dec 2026</p>
          <p className="time text-[34px] leading-none font-semibold">11:00</p>
        </div>
        <div className="text-muted-foreground text-right text-[11px] leading-relaxed">
          <s className="time">Thu 17 Dec · 11:00</s>
          <br />
          30 min · PKT
        </div>
      </div>
    </div>
  );
}
