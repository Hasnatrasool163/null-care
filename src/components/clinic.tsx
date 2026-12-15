"use client";
import { CalendarDays, RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getClinicInfo, listAppointments } from "@/lib/clinic-api";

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
          "Loading…"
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
export function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-3 p-4">
      <span className="sr-only">Loading…</span>
      <div className="bg-muted h-4 w-2/3 rounded" />
      <div className="bg-muted h-12 rounded" />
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
