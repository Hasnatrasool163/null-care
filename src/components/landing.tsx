"use client";
import Link from "next/link";
import { useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Phone,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { LiveDot, Monogram } from "@/components/ui/misc";
import { SlotBoard, Perforation } from "@/components/landing/slot-board";
import { ScrollToTop } from "@/components/scroll-to-top";
import { useReveal, useScrollReveal } from "@/lib/motion";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { ROLE_HOME, type SessionUser } from "@/shared/schemas/auth";
import type { Doctor } from "@/shared/schemas/clinic";

const WEEK = [
  [1, "Mon"],
  [2, "Tue"],
  [3, "Wed"],
  [4, "Thu"],
  [5, "Fri"],
] as const;

const NAV = [
  ["#how-it-works", "How it works"],
  ["#specialists", "Doctors"],
  ["#workspaces", "Workspaces"],
  ["#features", "Promises"],
] as const;

/** What the assistant will and won't do. Written as promises, not features. */
const PROMISES = [
  {
    title: "Nothing is saved until you say so",
    body: "Every booking, move or cancellation shows the doctor, the full date and the time first. Tap Confirm or reply “haan” within 15 minutes, or nothing changes.",
  },
  {
    title: "Emergencies skip the queue",
    body: "Mention chest pain, trouble breathing or heavy bleeding and the assistant stops booking and tells you to call 1122 or go to the nearest emergency department.",
  },
  {
    title: "Your visits are yours alone",
    body: "Patients only ever see their own appointments. Requests about someone else are refused before they reach the assistant.",
  },
  {
    title: "Doctors give the advice",
    body: "The assistant won’t diagnose or suggest medicine. It offers to book the right doctor instead.",
  },
  {
    title: "A taken slot is never a dead end",
    body: "If someone books your time first, you get the nearest free times as buttons, or you can join the waitlist for that slot.",
  },
  {
    title: "It ends up in your calendar",
    body: "Download a calendar invite (.ics) in Pakistan time with the clinic address and a reminder the day before. It opens in Apple, Google or Outlook Calendar.",
  },
] as const;

export function Landing({
  user,
  doctors,
  todayLabel,
}: {
  user: SessionUser | null;
  doctors: Doctor[];
  todayLabel: string;
}) {
  const ctaHref = user ? ROLE_HOME[user.role] : "/login";
  const ctaLabel = user ? "Open workspace" : "Sign in";
  const heroText = useRef<HTMLDivElement>(null);
  const rest = useRef<HTMLDivElement>(null);
  useReveal(heroText, [], { stagger: 0.08, y: 18 });
  useScrollReveal(rest);

  return (
    <div className="bg-background text-foreground min-h-dvh overflow-x-clip">
      <header className="bg-background/85 sticky top-0 z-30 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-8">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5"
            aria-label={`${BRAND.name} home`}
          >
            <BrandLogo className="size-8 shrink-0" />
            <span className="font-display truncate text-xl font-medium">
              {BRAND.name}
            </span>
          </Link>
          <nav
            aria-label="Landing navigation"
            className="text-muted-foreground hidden items-center gap-7 text-sm md:flex"
          >
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="hover:text-foreground transition-colors">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <span className="tag tag-muted hidden xl:inline-flex">
              <span className="time">{todayLabel}</span>
            </span>
            <ThemeToggle />
            <Button asChild size="sm">
              <Link href={ctaHref}>
                {ctaLabel}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
        <nav
          aria-label="Sections"
          className="text-muted-foreground flex gap-5 overflow-x-auto px-4 pb-2.5 text-[13px] [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden"
        >
          {NAV.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-foreground shrink-0 py-1">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <main className="[&_section[id]]:scroll-mt-28 md:[&_section[id]]:scroll-mt-20">
        {/* ---------------- Hero ---------------- */}
        <section className="paper-grid relative border-b">
          <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pt-12 pb-16 sm:px-8 sm:pt-20 sm:pb-24 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div ref={heroText} className="min-w-0">
              <p data-reveal className="eyebrow">
                ShifaCare Family Clinic · Islamabad
              </p>
              <h1
                data-reveal
                className="font-display mt-5 text-[44px] leading-[1.02] font-medium sm:text-6xl lg:text-[76px]"
              >
                Your next visit,{" "}
                <em className="text-primary font-normal">booked in a sentence.</em>
              </h1>
              <p
                data-reveal
                className="text-muted-foreground mt-6 max-w-xl text-base leading-relaxed sm:text-lg"
              >
                Tell the clinic assistant what you need, in English or Roman
                Urdu. It finds a free 30-minute slot with the right doctor and
                shows you exactly what will change. You decide.
              </p>
              <div data-reveal className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href={ctaHref}>
                    {user ? "Open workspace" : "Sign in to book"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#how-it-works">See a conversation</a>
                </Button>
              </div>
              <dl
                data-reveal
                className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t pt-5"
              >
                {[
                  ["Mon–Fri", "Clinic days"],
                  ["30 min", "Every visit"],
                  ["PKT", "Asia/Karachi"],
                ].map(([v, k]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-muted-foreground text-xs">{k}</dt>
                    <dd className="time mt-1 text-lg font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <SlotBoard className="mx-auto w-full max-w-[520px]" />
          </div>
        </section>

        <div ref={rest}>
          {/* ---------------- Conversation ---------------- */}
          <section id="how-it-works" className="border-b">
            <div className="mx-auto grid max-w-[1200px] gap-12 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
              <div className="min-w-0">
                <p data-reveal className="eyebrow">How it works</p>
                <h2
                  data-reveal
                  className="font-display mt-4 text-4xl leading-[1.05] font-medium sm:text-5xl"
                >
                  A conversation, <em className="font-normal">not a form.</em>
                </h2>
                <ol className="mt-10 space-y-8">
                  {[
                    [
                      "Say it how you’d say it",
                      "“Parson busy hoon, Friday kar do.” Type it, or dictate in English and edit the words before sending.",
                    ],
                    [
                      "Check what it understood",
                      "You see live progress while it checks, then a card comparing your current visit with the proposed one.",
                    ],
                    [
                      "Confirm, and it’s done",
                      "Reception’s board and your doctor’s schedule update straight away. Add the visit to your calendar.",
                    ],
                  ].map(([title, body], i) => (
                    <li data-reveal key={title} className="grid grid-cols-[2.5rem_1fr] gap-4">
                      <span className="font-display text-primary text-3xl leading-none italic">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="text-lg font-semibold">{title}</h3>
                        <p className="text-muted-foreground mt-1.5 leading-relaxed">
                          {body}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <figure
                aria-label="Example conversation with the booking assistant"
                className="bg-card shadow-elev-2 min-w-0 self-start rounded-2xl border"
              >
                <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <BrandLogo className="size-8 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">Booking assistant</p>
                      <p className="text-muted-foreground text-xs">Bilal Hassan · Tue 15 Dec</p>
                    </div>
                  </div>
                  <span className="tag tag-muted">Example</span>
                </div>
                <div className="space-y-4 p-4 text-[15px] sm:p-6">
                  <p
                    data-reveal
                    className="bg-primary text-primary-foreground ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5"
                  >
                    Parson busy hoon, Friday kar do
                  </p>
                  <p
                    data-reveal
                    className="text-muted-foreground flex items-center gap-2 text-xs"
                  >
                    <Check className="text-primary size-3.5" aria-hidden="true" />
                    Found your Thursday visit
                    <span aria-hidden="true">·</span>
                    <Check className="text-primary size-3.5" aria-hidden="true" />
                    Dr. Nadia is free Friday at 11:00
                  </p>
                  <div data-reveal className="bg-muted/70 max-w-[92%] rounded-2xl rounded-tl-md px-4 py-3">
                    Aap ki Thursday wali appointment abhi booked hai. Friday 18
                    December, 11:00 par shift kar doon?
                  </div>
                  <div
                    data-reveal
                    className="bg-background relative rounded-xl border"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-3">
                      <p className="font-medium">Dr. Nadia Rehman</p>
                      <span className="tag tag-sun">Review by 09:15 PKT</span>
                    </div>
                    <Perforation notch="var(--card)" />
                    <div className="grid grid-cols-2 gap-3 p-4 pt-3 text-sm">
                      <div className="min-w-0">
                        <p className="text-muted-foreground text-xs">Current</p>
                        <p className="text-muted-foreground mt-0.5 line-through">Thu 17 Dec</p>
                        <p className="time text-muted-foreground text-xl line-through">11:00</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-primary text-xs font-medium">Proposed</p>
                        <p className="mt-0.5 font-medium">Fri 18 Dec</p>
                        <p className="time text-xl font-semibold">11:00</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 border-t p-3" aria-hidden="true">
                      <span className="bg-primary text-primary-foreground inline-flex h-9 flex-1 items-center justify-center rounded-md px-3 text-[13px] font-medium whitespace-nowrap">
                        Confirm change
                      </span>
                      <span className="bg-card inline-flex h-9 flex-1 items-center justify-center rounded-md border px-3 text-[13px] font-medium whitespace-nowrap">
                        Keep appointment
                      </span>
                    </div>
                  </div>
                  <p
                    data-reveal
                    className="bg-primary text-primary-foreground ml-auto w-fit rounded-2xl rounded-br-md px-4 py-2.5"
                  >
                    haan
                  </p>
                  <div data-reveal className="bg-accent text-accent-foreground flex max-w-[92%] items-start gap-2 rounded-2xl rounded-tl-md px-4 py-3">
                    <Check className="mt-1 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      Done. Your appointment moved to Friday 18 December 2026 at{" "}
                      <span className="time font-semibold">11:00</span>.
                    </span>
                  </div>
                </div>
              </figure>
            </div>
          </section>

          {/* ---------------- Doctors timetable ---------------- */}
          <section id="specialists" className="bg-card border-b">
            <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-8 sm:py-28">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <p data-reveal className="eyebrow">Our doctors</p>
                  <h2
                    data-reveal
                    className="font-display mt-4 text-4xl leading-[1.05] font-medium sm:text-5xl"
                  >
                    {doctors.length === 3 ? "Three doctors," : "Our doctors,"}{" "}
                    <em className="font-normal">one honest timetable.</em>
                  </h2>
                </div>
                <Button data-reveal asChild variant="outline">
                  <Link href={ctaHref}>
                    Check availability
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>

              {/* Desktop: a real timetable */}
              <div data-reveal className="mt-12 hidden overflow-hidden rounded-2xl border md:block">
                <table className="w-full table-fixed text-sm">
                  <caption className="sr-only">Doctors’ working days and hours</caption>
                  <thead className="bg-muted/60">
                    <tr>
                      <th scope="col" className="text-muted-foreground w-[32%] px-5 py-3 text-left text-xs font-medium">
                        Doctor
                      </th>
                      {WEEK.map(([, d]) => (
                        <th key={d} scope="col" className="text-muted-foreground px-2 py-3 text-center text-xs font-medium">
                          {d}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {doctors.map((d) => (
                      <tr key={d.id} className="bg-card">
                        <th scope="row" className="px-5 py-4 text-left font-normal">
                          <div className="flex items-center gap-3">
                            <Monogram name={d.name} />
                            <div className="min-w-0">
                              <p className="font-semibold">{d.name}</p>
                              <p className="text-muted-foreground text-xs">{d.speciality}</p>
                            </div>
                          </div>
                        </th>
                        {WEEK.map(([n, day]) => {
                          const on = d.workingDays.includes(n);
                          return (
                            <td key={day} className="px-1.5 py-4 text-center">
                              {on ? (
                                <span className="bg-accent text-accent-foreground time inline-flex h-9 w-full items-center justify-center rounded-md text-[12px] font-medium lg:text-[13px]">
                                  {d.startTime}–{d.endTime}
                                </span>
                              ) : (
                                <span className="text-muted-foreground/60 inline-flex h-9 items-center" aria-label="Not working">
                                  —
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Phones: one card per doctor with a day strip */}
              <ul className="mt-10 space-y-3 md:hidden">
                {doctors.map((d) => (
                  <li data-reveal key={d.id} className="bg-background rounded-xl border p-4">
                    <div className="flex items-center gap-3">
                      <Monogram name={d.name} />
                      <div className="min-w-0">
                        <p className="font-semibold">{d.name}</p>
                        <p className="text-muted-foreground text-xs">{d.speciality}</p>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-5 gap-1.5">
                      {WEEK.map(([n, day]) => {
                        const on = d.workingDays.includes(n);
                        return (
                          <span
                            key={day}
                            className={cn(
                              "flex h-9 items-center justify-center rounded-md text-xs font-medium",
                              on ? "bg-accent text-accent-foreground" : "text-muted-foreground/60 border border-dashed",
                            )}
                          >
                            <span className="sr-only">{on ? "Works" : "Off"} </span>
                            {day}
                          </span>
                        );
                      })}
                    </div>
                    <p className="text-muted-foreground mt-3 text-xs">
                      Consultations <span className="time text-foreground">{d.startTime}–{d.endTime}</span>
                    </p>
                  </li>
                ))}
              </ul>
              <p data-reveal className="text-muted-foreground mt-5 text-sm">
                Closed Saturday and Sunday. The last slot starts 30 minutes before closing.
              </p>
            </div>
          </section>

          {/* ---------------- Workspaces ---------------- */}
          <section id="workspaces" className="border-b">
            <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-8 sm:py-28">
              <p data-reveal className="eyebrow">Workspaces</p>
              <h2
                data-reveal
                className="font-display mt-4 max-w-3xl text-4xl leading-[1.05] font-medium sm:text-5xl"
              >
                One schedule. <em className="font-normal">Three ways to see it.</em>
              </h2>

              <div className="mt-14 grid gap-5 lg:grid-cols-3">
                <Workspace
                  who="Patients"
                  route="/chat"
                  lead="Chat on one side, your appointments on the other."
                  points={[
                    "Book for yourself or a family member",
                    "Move a visit, keep the same time",
                    "Join a waitlist when a slot is taken",
                  ]}
                >
                  <div className="space-y-2 text-[13px]">
                    <p className="bg-primary text-primary-foreground ml-auto w-fit rounded-xl rounded-br-sm px-3 py-1.5">
                      Book Dr. Amna for my son
                    </p>
                    <div className="bg-card relative rounded-lg border">
                      <div className="flex items-center justify-between gap-2 p-3 pb-2">
                        <span className="font-medium">Dr. Amna Farooq</span>
                        <span className="tag tag-sun">Not booked yet</span>
                      </div>
                      <Perforation notch="var(--muted)" />
                      <div className="flex items-end justify-between p-3 pt-2">
                        <span className="text-muted-foreground text-xs">Thu 17 Dec</span>
                        <span className="time text-xl font-semibold">12:30</span>
                      </div>
                    </div>
                  </div>
                </Workspace>

                <Workspace
                  who="Reception"
                  route="/reception"
                  lead="The whole clinic on one board that keeps itself current."
                  points={[
                    "Filter by doctor, date or status",
                    "Switch to the day grid to spot free slots",
                    "Open any visit to see who changed what",
                  ]}
                >
                  <div className="bg-card rounded-lg border text-[13px]">
                    <div className="text-muted-foreground flex items-center gap-2 border-b px-3 py-2 text-xs">
                      <LiveDot />
                      Live · refreshes every 20 seconds
                    </div>
                    {[
                      ["Bilal Hassan", "Dr. Nadia", "Fri 11:00", "Moved"],
                      ["Usama Tariq", "Dr. Kashif", "Wed 16:00", "Booked"],
                      ["Rabia Anwar", "Dr. Amna", "Thu 11:00", "Booked"],
                    ].map(([p, d, t, s]) => (
                      <div key={p} className="grid grid-cols-[1fr_auto] items-center gap-2 border-b px-3 py-2 last:border-0">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {d} · <span className="time">{t}</span>
                          </p>
                        </div>
                        <span className={cn("tag", s === "Moved" && "tag-sun")}>{s}</span>
                      </div>
                    ))}
                  </div>
                </Workspace>

                <Workspace
                  who="Doctors"
                  route="/schedule"
                  lead="A quiet, read-only list of who is coming in."
                  points={[
                    "Only your own patients, grouped by day",
                    "Visit reasons and family bookings at a glance",
                    "Nothing to edit, nothing to break",
                  ]}
                >
                  <div className="bg-card rounded-lg border text-[13px]">
                    <p className="font-display border-b px-3 py-2 text-base">Wednesday 16 December</p>
                    {[
                      ["15:30", "Hira Siddiqui", "Tooth sensitivity"],
                      ["16:00", "Usama Tariq", "Check-up"],
                    ].map(([t, p, r]) => (
                      <div key={t} className="flex items-center gap-3 border-b px-3 py-2 last:border-0">
                        <span className="time text-primary w-11 shrink-0 font-semibold">{t}</span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p}</p>
                          <p className="text-muted-foreground truncate text-xs">{r}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Workspace>
              </div>
            </div>
          </section>

          {/* ---------------- Promises ---------------- */}
          <section id="features" className="border-b">
            <div className="mx-auto grid max-w-[1200px] gap-12 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
              <div className="min-w-0">
                <p data-reveal className="eyebrow">What it will and won’t do</p>
                <h2
                  data-reveal
                  className="font-display mt-4 text-4xl leading-[1.05] font-medium sm:text-5xl"
                >
                  Careful by <em className="font-normal">design.</em>
                </h2>
                <div
                  data-reveal
                  role="note"
                  className="border-destructive/25 bg-destructive/5 mt-8 rounded-xl border p-5"
                >
                  <p className="text-destructive font-semibold">In an emergency, don’t book. Call.</p>
                  <p className="text-muted-foreground mt-1.5 text-sm">
                    For chest pain, difficulty breathing or severe bleeding, call
                    Rescue 1122 or go to the nearest emergency department.
                  </p>
                  <Button asChild variant="destructive" size="sm" className="mt-4">
                    <a href="tel:1122">
                      <Phone className="size-4" aria-hidden="true" />
                      Call 1122
                    </a>
                  </Button>
                </div>
              </div>
              <ol className="divide-y border-y">
                {PROMISES.map((p, i) => (
                  <li data-reveal key={p.title} className="grid grid-cols-[2.25rem_1fr] gap-4 py-6">
                    <span className="time text-muted-foreground pt-0.5 text-sm">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold">{p.title}</h3>
                      <p className="text-muted-foreground mt-1.5 leading-relaxed">{p.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* ---------------- Closing ---------------- */}
          <section className="px-4 py-16 sm:px-8 sm:py-24">
            <div
              data-reveal
              className="bg-deep text-deep-foreground mx-auto grid max-w-[1200px] items-center gap-10 overflow-hidden rounded-3xl p-8 sm:p-14 lg:grid-cols-[1.1fr_0.9fr]"
            >
              <div className="min-w-0">
                <p className="text-deep-foreground/70 font-mono text-[11px] tracking-[0.14em] uppercase">
                  Ready when you are
                </p>
                <h2 className="font-display mt-4 text-4xl leading-[1.05] font-medium sm:text-5xl">
                  Come in when it <em className="font-normal">suits you.</em>
                </h2>
                <p className="text-deep-foreground/70 mt-5 max-w-md leading-relaxed">
                  Sign in as a patient, receptionist or doctor. The sign-in page
                  lists demo accounts you can try straight away.
                </p>
                <Button asChild size="lg" className="bg-deep-foreground text-deep hover:bg-deep-foreground/90 mt-8">
                  <Link href={ctaHref}>
                    {user ? "Go to your workspace" : "Sign in to ShifaCare"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
              <SlotBoard tone="deep" compact className="hidden w-full lg:block" />
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="size-7" />
              <span className="font-display text-lg font-medium">{BRAND.name} Family Clinic</span>
            </div>
            <p className="text-muted-foreground mt-3 max-w-xs text-sm">
              Islamabad. A demonstration clinic: doctors, patients and
              appointments here are fictional.
            </p>
          </div>
          <div>
            <p className="eyebrow">Hours</p>
            <ul className="text-muted-foreground mt-3 space-y-1.5 text-sm">
              <li>Monday to Friday</li>
              <li>30-minute appointments</li>
              <li>Pakistan time (PKT)</li>
            </ul>
          </div>
          <div>
            <p className="eyebrow">Explore</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {NAV.map(([href, label]) => (
                <li key={href}>
                  <a href={href} className="text-muted-foreground hover:text-foreground">
                    {label}
                  </a>
                </li>
              ))}
              <li>
                <Link href={ctaHref} className="text-primary font-medium hover:underline">
                  {ctaLabel}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="text-muted-foreground mx-auto flex max-w-[1200px] flex-wrap justify-between gap-2 border-t px-4 py-5 text-xs sm:px-8">
          <span>© 2026 {BRAND.name}</span>
          <span>Emergency? Call 1122.</span>
        </div>
      </footer>
      <ScrollToTop />
    </div>
  );
}

function Workspace({
  who,
  route,
  lead,
  points,
  children,
}: {
  who: string;
  route: string;
  lead: string;
  points: readonly string[];
  children: React.ReactNode;
}) {
  return (
    <article data-reveal className="bg-card flex min-w-0 flex-col rounded-2xl border">
      <div className="bg-muted/60 rounded-t-2xl border-b p-4 sm:p-5">{children}</div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-2xl font-medium">{who}</h3>
          <span className="time text-muted-foreground text-xs">{route}</span>
        </div>
        <p className="mt-2 font-medium">{lead}</p>
        <ul className="text-muted-foreground mt-4 space-y-2 text-sm">
          {points.map((p) => (
            <li key={p} className="flex gap-2">
              <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
