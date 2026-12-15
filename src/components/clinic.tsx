"use client";
import { CalendarDays, RefreshCw, CloudOff } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getClinicInfo, listAppointments } from "@/lib/clinic-api";
import { Skeleton } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function useClinic() {
  return useQuery({
    queryKey: ["clinic"],
    queryFn: getClinicInfo,
    staleTime: 60000,
  });
}
export function useVisits() {
  return useQuery({
    queryKey: ["visits"],
    queryFn: () => listAppointments(),
    staleTime: 5000,
    refetchInterval: 20000,
    refetchOnWindowFocus: true,
  });
}

/** "Clinic date" pill. The clinic runs on a pinned clock, so we always show it. */
export function ClinicDate({ className }: { className?: string }) {
  const info = useClinic();
  return (
    <span
      className={cn(
        "bg-card text-foreground inline-flex h-10 min-w-0 items-center gap-2 rounded-md border px-3 text-sm whitespace-nowrap",
        className,
      )}
    >
      <CalendarDays size={16} className="text-primary shrink-0" aria-hidden="true" />
      <span className="text-muted-foreground">Clinic date</span>
      {info.data ? (
        <span className="font-medium">
          {info.data.todayLabel}
          <span className="time text-muted-foreground ml-1.5 text-xs">{info.data.nowTime} PKT</span>
        </span>
      ) : info.isError ? (
        <button onClick={() => info.refetch()} className="text-primary font-medium underline">
          Retry
        </button>
      ) : (
        <Skeleton className="inline-block h-4 w-28 rounded-full" />
      )}
    </span>
  );
}

export function longDate(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    dateStyle: "full",
    timeZone: "UTC",
  });
}
export function dayParts(date: string) {
  const d = new Date(date + "T12:00:00Z");
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  return { weekday: f({ weekday: "long" }), short: f({ weekday: "short" }), day: f({ day: "numeric" }), month: f({ month: "short" }) };
}

/** Inline error with a retry. Says what failed and that nothing changed. */
export function Retry({ retry, what, className }: { retry: () => void; what: string; className?: string }) {
  return (
    <div
      role="alert"
      className={cn(
        "border-destructive/25 bg-destructive/5 flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm",
        className,
      )}
    >
      <CloudOff size={18} className="text-destructive shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <span className="font-medium">Couldn’t load {what}.</span>{" "}
        <span className="text-muted-foreground">Check your connection.</span>
      </p>
      <Button size="sm" variant="outline" onClick={retry}>
        <RefreshCw size={14} aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Skeletons. Each mirrors the real component's box model exactly.     */
/* ------------------------------------------------------------------ */

/** Mirrors <Message> list: assistant row (avatar + bubble), user bubble, assistant + proposal card. */
export function ChatSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading conversation…</span>
      <div className="flex items-start gap-3">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="w-full max-w-[34rem] space-y-2">
          <Skeleton className="h-[68px] w-4/5 rounded-2xl rounded-tl-md" />
        </div>
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-12 w-56 rounded-2xl rounded-br-md" />
      </div>
      <div className="flex items-start gap-3">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="w-full max-w-[34rem] space-y-3">
          <Skeleton className="h-11 w-3/5 rounded-2xl rounded-tl-md" />
          <div className="bg-card rounded-xl border p-4">
            <Skeleton className="h-3 w-24 rounded-full" />
            <Skeleton className="mt-3 h-5 w-48 rounded-full" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Skeleton className="h-16 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
            </div>
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-10 w-36 rounded-md" />
              <Skeleton className="h-10 w-28 rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Mirrors <VisitTicket>: stub header, big time, perforation, three actions. */
export function VisitsSkeleton({ count = 1 }: { count?: number }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading appointments…</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="bg-card overflow-hidden rounded-xl border">
          <div className="flex items-start justify-between gap-3 p-4">
            <div className="space-y-2.5">
              <Skeleton className="h-3 w-24 rounded-full" />
              <Skeleton className="h-9 w-24 rounded-md" />
              <Skeleton className="h-4 w-44 rounded-full" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <div className="flex items-center gap-3 px-4 pb-4">
            <Skeleton className="size-9 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32 rounded-full" />
              <Skeleton className="h-3 w-24 rounded-full" />
            </div>
          </div>
          <div className="border-t border-dashed" />
          <div className="flex gap-2 p-3">
            <Skeleton className="h-9 flex-1 rounded-md" />
            <Skeleton className="h-9 w-20 rounded-md" />
            <Skeleton className="size-9 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Mirrors the doctor timetable rows: monogram, name, speciality, 5 day cells, hours. */
export function DoctorsSkeleton() {
  return (
    <div role="status" className="divide-y">
      <span className="sr-only">Loading doctors…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 py-3.5">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-36 rounded-full" />
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map((d) => (
                <Skeleton key={d} className="h-5 w-7 rounded" />
              ))}
            </div>
          </div>
          <Skeleton className="h-4 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Mirrors the visit picker: either the date + 3-col time grid, or field rows. */
export function PickerSkeleton({ times = false }: { times?: boolean }) {
  return (
    <div role="status">
      <span className="sr-only">Loading {times ? "available times" : "visit options"}…</span>
      {times ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-md" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-20 rounded-full" />
              <Skeleton className="h-11 w-full rounded-md" />
            </div>
          ))}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-md" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
