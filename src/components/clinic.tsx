"use client";
import { CalendarDays, RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getClinicInfo, listAppointments } from "@/lib/clinic-api";
import { Skeleton } from "@/components/ui/misc";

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
export function ClinicDate() {
  const info = useClinic();
  return (
    <span className="lineup text-xs font-medium sm:text-sm">
      <CalendarDays size={16} />
      Clinic date:{" "}
      {info.data?.todayLabel ??
        (info.isError ? (
          <button onClick={() => info.refetch()} className="underline">
            Retry
          </button>
        ) : (
          <Skeleton className="inline-block h-4 w-32 rounded-full align-middle" />
        ))}
    </span>
  );
}
export function longDate(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    dateStyle: "full",
    timeZone: "UTC",
  });
}
export function ScheduleSkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading schedule…</span>
      {[0, 1].map((card) => (
        <section key={card} className="surface">
          <div className="p-5">
            <Skeleton className="h-6 w-52 rounded-full" />
          </div>
          {[0, 1].map((row) => (
            <div
              key={row}
              className="flex flex-wrap items-center gap-4 border-t p-5"
            >
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-4 w-36 rounded-full" />
              <Skeleton className="h-4 w-48 rounded-full" />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
export function PickerSkeleton({ times = false }: { times?: boolean }) {
  return (
    <div role="status">
      <span className="sr-only">
        Loading {times ? "available times" : "visit options"}…
      </span>
      {times ? (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-10 rounded-xl" />
          ))}
        </div>
      ) : (
        [0, 1].map((i) => (
          <div key={i} className="mb-4 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        ))
      )}
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div role="status" className="space-y-5 py-2">
      <span className="sr-only">Loading conversation…</span>
      <div className="flex items-start gap-3">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="w-full max-w-md space-y-2">
          <Skeleton className="h-4 w-3/4 rounded-full" />
          <Skeleton className="h-4 w-1/2 rounded-full" />
        </div>
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-10 w-52 rounded-2xl" />
      </div>
      <div className="flex items-start gap-3">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="w-full max-w-sm space-y-2">
          <Skeleton className="h-4 w-5/6 rounded-full" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export function VisitsSkeleton() {
  return (
    <div role="status" className="mt-4 space-y-3">
      <span className="sr-only">Loading appointments…</span>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-3 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-3.5 w-48 rounded-full" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-9 w-24 rounded-xl" />
            <Skeleton className="h-9 w-20 rounded-xl" />
            <Skeleton className="h-9 w-9 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DoctorsSkeleton() {
  return (
    <div role="status" className="mt-2 divide-y">
      <span className="sr-only">Loading doctors…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 py-4 last:pb-0">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-3.5 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SlotsSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading slots…</span>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-11 w-full rounded-xl" />
      ))}
    </div>
  );
}

export function HistorySkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading history…</span>
      {[0, 1].map((i) => (
        <div key={i} className="border-primary/40 space-y-2 border-l-2 px-4 py-1">
          <Skeleton className="h-4 w-52 rounded-full" />
          <Skeleton className="h-3 w-32 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading appointments…</span>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-11 w-40 rounded-xl" />
        <Skeleton className="h-11 w-40 rounded-xl" />
        <Skeleton className="h-11 w-32 rounded-xl" />
      </div>
      <div className="surface divide-y p-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="grid items-center gap-3 px-4 py-4 md:grid-cols-[1fr_1.15fr_1fr_100px_20px]"
          >
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-4 w-40 rounded-full" />
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="size-4 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
export function Retry({ retry, what }: { retry: () => void; what: string }) {
  return (
    <div className="fail" role="alert">
      Couldn’t load {what}.{" "}
      <button
        className="inline-flex items-center gap-1 underline"
        onClick={retry}
      >
        <RefreshCw size={13} />
        Try again
      </button>
    </div>
  );
}
