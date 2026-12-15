import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  Languages,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ClinicArt } from "@/components/clinic-art";
import { BRAND } from "@/lib/brand";
import { ROLE_HOME, type SessionUser } from "@/shared/schemas/auth";
import type { Doctor } from "@/shared/schemas/clinic";

const DAY_SHORT = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatWorkingDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.join(",") === "1,2,3,4,5") return "Mon–Fri";
  return sorted.map((d) => DAY_SHORT[d] ?? "").filter(Boolean).join(", ");
}

function initials(name: string): string {
  return name
    .replace(/^Dr\.?\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
}

const FEATURES = [
  {
    icon: Languages,
    title: "English & Roman Urdu AI",
    description:
      "Patients write naturally—whether in English or Roman Urdu—and the assistant understands doctor, date, day-part, and rescheduling intent.",
  },
  {
    icon: ShieldCheck,
    title: "Confirm-before-write cards",
    description:
      "Every booking, reschedule, or cancellation presents a 15-minute confirmation card first. Nothing changes in the schedule until you confirm.",
  },
  {
    icon: CalendarClock,
    title: "Conflict-free 30-min grid",
    description:
      "Strict clinic hours, working-day checks, and atomic database locking prevent double-bookings and automatically suggest the nearest open slots.",
  },
  {
    icon: Users,
    title: "Role-based workspaces",
    description:
      "Dedicated views for patients, reception staff, and doctors—keeping front-desk oversight, daily schedules, and self-service booking in sync.",
  },
  {
    icon: CalendarPlus,
    title: "Audit log & .ics export",
    description:
      "Every appointment change records who acted and when in an immutable history log, alongside one-click Asia/Karachi calendar downloads.",
  },
  {
    icon: Lock,
    title: "Privacy & safety guardrails",
    description:
      "Deterministic guards catch emergencies immediately, block cross-patient data access, and enforce per-role permissions at the server layer.",
  },
] as const;

const STEPS = [
  {
    step: "01",
    title: "Describe what you need",
    body: "Ask to book a new visit, move an existing appointment, or check when a specialist is free.",
  },
  {
    step: "02",
    title: "Review confirmation card",
    body: "Verify the doctor, date, and 30-minute slot on a clear summary card before anything is saved.",
  },
  {
    step: "03",
    title: "Confirmed & synced",
    body: "One tap commits the change atomically, updates reception and doctor schedules, and unlocks .ics export.",
  },
] as const;

const WORKSPACES = [
  {
    role: "Patients",
    route: "/chat",
    icon: AudioLines,
    summary: "Conversational booking assistant with live appointment sidebar.",
    points: [
      "Book, reschedule, or cancel in plain English or Roman Urdu",
      "Tap quick-pick slot alternatives when a time is taken",
      "Download .ics reminders with 24-hour clinic alerts",
    ],
  },
  {
    role: "Reception",
    route: "/reception",
    icon: CalendarCheck2,
    summary: "Full clinic visibility across doctors, dates, and audit trails.",
    points: [
      "Filter all appointments by doctor, date, or booking status",
      "Switch to day-grid view to see open vs. booked slots",
      "Inspect per-appointment change history and reset demo data",
    ],
  },
  {
    role: "Doctors",
    route: "/schedule",
    icon: Stethoscope,
    summary: "Focused daily consultation lineup without administrative clutter.",
    points: [
      "View upcoming booked patients grouped cleanly by date",
      "See visit reasons and family booking notes at a glance",
      "Scoped strictly to your own consultation schedule",
    ],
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

  return (
    <div className="bg-background text-foreground min-h-dvh">
      {/* Sticky Minimal Header */}
      <header className="bg-background/90 sticky top-0 z-30 border-b backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight"
          >
            <BrandLogo className="size-8" />
            <span className="text-[17px]">{BRAND.name}</span>
          </Link>
          <nav
            aria-label="Landing navigation"
            className="text-muted-foreground hidden items-center gap-7 text-sm font-medium md:flex"
          >
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How it works
            </a>
            <a href="#specialists" className="hover:text-foreground transition-colors">
              Specialists
            </a>
            <a href="#workspaces" className="hover:text-foreground transition-colors">
              Workspaces
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <span className="tag hidden sm:inline-flex">
              <Clock size={13} />
              {todayLabel}
            </span>
            <Link href={ctaHref} className="action solid px-4">
              {ctaLabel}
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Asymmetric Hero Section */}
        <section className="mx-auto max-w-[1200px] px-5 pt-12 pb-16 sm:px-8 sm:pt-16 sm:pb-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
            <div className="space-y-6">
              <div className="tag px-3 py-1.5 text-xs">
                <Sparkles size={13} />
                ShifaCare Family Clinic · Islamabad
              </div>
              <h1 className="text-4xl leading-[1.08] font-semibold tracking-[-0.035em] sm:text-5xl lg:text-[54px]">
                Clinic scheduling,
                <br />
                <span className="text-primary">made conversational.</span>
              </h1>
              <p className="text-muted-foreground max-w-xl text-base leading-relaxed sm:text-lg">
                Book, reschedule, or cancel appointments in English or Roman Urdu
                with conflict-free 30-minute slots, confirm-before-write safety
                cards, and synchronized reception and doctor schedules.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href={ctaHref} className="action solid min-h-12 px-6 text-base">
                  {user ? "Open workspace" : "Sign in to book"}
                  <ArrowRight size={16} />
                </Link>
                <a
                  href="#features"
                  className="action min-h-12 px-5 text-base"
                >
                  Explore features
                </a>
              </div>
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} className="text-primary" />
                  Mon–Fri clinic hours
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} className="text-primary" />
                  30-min slot grid
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} className="text-primary" />
                  .ics calendar export
                </span>
              </div>
            </div>

            {/* Product Preview Card */}
            <div className="surface shadow-elev-2 overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between border-b px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="tag size-9 justify-center">
                    <AudioLines size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Booking assistant</p>
                    <p className="text-muted-foreground text-xs">
                      Live confirmation workflow
                    </p>
                  </div>
                </div>
                <span className="tag">PKT · Asia/Karachi</span>
              </div>
              <div className="space-y-4 p-5">
                <div className="flex justify-end">
                  <div className="bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm">
                    Book Dr. Nadia tomorrow at 11:00 AM for a follow-up.
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="tag size-8 shrink-0 justify-center">
                    <AudioLines size={15} />
                  </span>
                  <div className="w-full space-y-3">
                    <p className="text-sm leading-relaxed">
                      Please review the details below and confirm to book this
                      visit:
                    </p>
                    <div className="bg-background space-y-3 rounded-2xl border p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="tag">Book appointment</span>
                        <span className="text-muted-foreground text-xs">
                          Expires in 15m
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold">
                          Dr. Nadia Rehman
                        </p>
                        <p className="text-muted-foreground text-xs">
                          General Physician · Thu 17 Dec 2026, 11:00
                        </p>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <span className="action solid min-h-9 flex-1 text-xs">
                          <Check size={14} />
                          Confirm
                        </span>
                        <span className="action min-h-9 flex-1 text-xs">
                          <X size={14} />
                          Decline
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-muted/60 text-muted-foreground border-t px-5 py-3 text-xs">
                Nothing changes in the clinic schedule until you confirm.
              </div>
            </div>
          </div>
        </section>

        {/* Core Features Bento Grid */}
        <section id="features" className="border-t py-16 sm:py-20">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
                Core features
              </p>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Designed for safe, fast clinic booking
              </h2>
              <p className="text-muted-foreground text-base">
                Every request is validated against real doctor schedules and
                transactional database locks before an appointment is created or
                modified.
              </p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <article
                  key={title}
                  className="surface flex flex-col justify-between p-6 transition-shadow hover:shadow-elev-2"
                >
                  <div>
                    <span className="tag size-11 justify-center rounded-xl">
                      <Icon size={20} />
                    </span>
                    <h3 className="mt-4 text-lg font-semibold tracking-tight">
                      {title}
                    </h3>
                    <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                      {description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t py-16 sm:py-20">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="max-w-xl space-y-2">
              <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
                How it works
              </p>
              <h2 className="text-3xl font-semibold tracking-tight">
                Three steps from request to calendar
              </h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.step} className="surface p-6">
                  <span className="text-primary font-mono text-xs font-semibold">
                    STEP {s.step}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight">
                    {s.title}
                  </h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                    {s.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Clinic Specialists */}
        <section id="specialists" className="border-t py-16 sm:py-20">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl space-y-2">
                <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
                  Our specialists
                </p>
                <h2 className="text-3xl font-semibold tracking-tight">
                  Dedicated family care physicians
                </h2>
              </div>
              <Link href={ctaHref} className="action">
                Check availability
                <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {doctors.map((d) => (
                <div key={d.id} className="surface p-6">
                  <div className="flex items-center gap-3.5">
                    <span className="tag size-12 shrink-0 justify-center rounded-2xl text-sm font-semibold">
                      {initials(d.name)}
                    </span>
                    <div>
                      <h3 className="font-semibold tracking-tight">{d.name}</h3>
                      <p className="text-muted-foreground text-sm">
                        {d.speciality}
                      </p>
                    </div>
                  </div>
                  <dl className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-sm">
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        Working days
                      </dt>
                      <dd className="mt-0.5 font-medium">
                        {formatWorkingDays(d.workingDays)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        Consultation hours
                      </dt>
                      <dd className="mt-0.5 font-mono text-xs font-medium sm:text-sm">
                        {d.startTime} – {d.endTime}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Workspaces by Role */}
        <section id="workspaces" className="border-t py-16 sm:py-20">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
            <div className="max-w-xl space-y-2">
              <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
                Role-based workspaces
              </p>
              <h2 className="text-3xl font-semibold tracking-tight">
                Tailored for every clinic role
              </h2>
            </div>
            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {WORKSPACES.map(({ role, route, icon: Icon, summary, points }) => (
                <div key={role} className="surface flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tag px-3 py-1">
                      <Icon size={14} />
                      {role}
                    </span>
                    <span className="text-muted-foreground font-mono text-xs">
                      {route}
                    </span>
                  </div>
                  <p className="mt-4 text-sm font-medium leading-relaxed">
                    {summary}
                  </p>
                  <ul className="text-muted-foreground mt-4 space-y-2.5 border-t pt-4 text-sm">
                    {points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <Check
                          size={15}
                          className="text-primary mt-0.5 shrink-0"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA Banner */}
        <section className="mx-auto max-w-[1200px] px-5 pb-16 sm:px-8 sm:pb-24">
          <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-[#104c49] p-8 text-white sm:p-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-[0.18em] text-teal-100 uppercase">
                Ready when you are
              </p>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Start managing visits with ShifaCare
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-teal-50 sm:text-base">
                Sign in with your patient, reception, or doctor account—or try
                one of the built-in demo accounts on the sign-in screen.
              </p>
              <div className="pt-2">
                <Link
                  href={ctaHref}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-[#104c49] transition-colors hover:bg-teal-50"
                >
                  {user ? "Go to your workspace" : "Sign in to ShifaCare"}
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
            <div className="hidden overflow-hidden rounded-2xl bg-[#0c3c39]/60 lg:block">
              <ClinicArt />
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t py-8">
        <div className="text-muted-foreground mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 text-sm sm:px-8">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <BrandLogo className="size-6" />
            <span>{BRAND.name} Family Clinic · Islamabad</span>
          </div>
          <p>Mon–Fri · 30-minute appointments · Asia/Karachi (PKT)</p>
        </div>
      </footer>
    </div>
  );
}
