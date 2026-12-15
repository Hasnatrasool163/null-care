import { Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

/*
 * Staff skeletons. Each one copies the paddings, gaps and heights of the real
 * component in staff.tsx / change-history.tsx, so content lands in place
 * without a layout jump. Change both together.
 */

/** Shared responsive row template for the appointment list (header, rows, skeleton). */
export const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3.5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1fr)_96px_16px] md:items-center md:gap-x-4 md:px-5";

export function StaffHeaderSkeleton({ action = false }: { action?: boolean }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
      <div className="min-w-0">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="mt-3 h-9 w-56 rounded-lg sm:h-10" />
        <Skeleton className="mt-3 h-4 w-64 max-w-full rounded-full" />
      </div>
      {action && <Skeleton className="h-10 w-44 rounded-md" />}
    </header>
  );
}

export function StatStripSkeleton() {
  return (
    <div className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xl border lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="bg-card p-4 sm:p-5">
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="mt-2.5 h-8 w-12 rounded-md" />
          <Skeleton className="mt-2 h-3 w-24 max-w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ToolbarSkeleton() {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <Skeleton className="h-11 w-[214px] rounded-lg" />
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:ml-auto">
        <Skeleton className="col-span-2 h-11 rounded-md sm:w-52" />
        <Skeleton className="h-11 rounded-md sm:w-44" />
        <Skeleton className="h-11 rounded-md sm:w-40" />
        <Skeleton className="col-span-2 h-10 w-28 rounded-md sm:col-span-1" />
      </div>
    </div>
  );
}

export function AppointmentRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={cn(ROW_GRID, "border-t")}>
          <div className="col-start-1 row-start-1 space-y-1.5">
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-3 w-40 max-w-full rounded-full" />
          </div>
          <Skeleton className="col-start-2 row-start-1 h-6 w-[72px] rounded-full md:col-start-4" />
          <div className="col-span-2 row-start-2 space-y-1.5 md:col-span-1 md:col-start-2 md:row-start-1">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-3 w-24 rounded-full" />
          </div>
          <div className="col-span-2 row-start-3 md:col-span-1 md:col-start-3 md:row-start-1">
            <Skeleton className="h-4 w-40 max-w-full rounded-full" />
          </div>
          <Skeleton className="hidden size-4 rounded md:col-start-5 md:row-start-1 md:block" />
        </div>
      ))}
    </>
  );
}

export function AppointmentListSkeleton() {
  return (
    <section className="surface overflow-hidden">
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 md:px-5">
        <Skeleton className="h-6 w-40 rounded-md" />
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>
      <div className="bg-muted/60 hidden border-t md:block">
        <div className={cn(ROW_GRID, "py-2.5")}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-3 w-16 rounded-full" />
          ))}
        </div>
      </div>
      <AppointmentRowsSkeleton />
    </section>
  );
}

/** Body of a day-schedule doctor column while its slots load (6 × 30-min slots). */
export function SlotListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ol role="status" className="space-y-1.5 p-3">
      <span className="sr-only">Loading slots…</span>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-2">
          <Skeleton className="h-3.5 w-10 rounded-full" />
          <Skeleton className="h-11 rounded-md" />
        </li>
      ))}
    </ol>
  );
}

export function SlotColumnSkeleton() {
  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center gap-3 p-4">
        <Skeleton className="size-10 rounded-full" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-3 w-24 rounded-full" />
        </div>
        <Skeleton className="h-4 w-8 rounded-full" />
      </div>
      <div className="bg-muted h-1" />
      <SlotListSkeleton />
    </section>
  );
}

export function ReceptionBodySkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading appointments…</span>
      <StatStripSkeleton />
      <ToolbarSkeleton />
      <AppointmentListSkeleton />
    </div>
  );
}

export function ReceptionPageSkeleton() {
  return (
    <div className="space-y-6 pb-8">
      <StaffHeaderSkeleton action />
      <ReceptionBodySkeleton />
    </div>
  );
}

/** Doctor agenda: tab switch + summary line + two day groups. */
export function AgendaGroupSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-32 rounded-md" />
          <Skeleton className="h-3 w-28 rounded-full" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <ol>
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="grid grid-cols-[72px_minmax(0,1fr)] gap-4 border-t px-5 py-4 sm:grid-cols-[88px_minmax(0,1fr)]">
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-16 rounded-md" />
              <Skeleton className="h-3 w-12 rounded-full" />
            </div>
            <div className="space-y-2 pt-0.5">
              <Skeleton className="h-5 w-36 rounded-full" />
              <Skeleton className="h-3.5 w-52 max-w-full rounded-full" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function DoctorBodySkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading schedule…</span>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-11 w-[196px] rounded-lg" />
        <Skeleton className="h-4 w-56 rounded-full" />
      </div>
      <AgendaGroupSkeleton rows={2} />
      <AgendaGroupSkeleton rows={1} />
    </div>
  );
}

export function DoctorPageSkeleton() {
  return (
    <div className="space-y-6 pb-8">
      <StaffHeaderSkeleton />
      <DoctorBodySkeleton />
    </div>
  );
}

/** Change-history dialog body while entries load. */
export function HistorySkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading history…</span>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
        <Skeleton className="h-11 rounded-md sm:w-40" />
        <Skeleton className="h-11 rounded-md sm:w-44" />
        <Skeleton className="col-span-2 h-10 w-44 rounded-md sm:col-span-1" />
      </div>
      <ol className="space-y-5">
        {[0, 1].map((i) => (
          <li key={i} className="grid grid-cols-[32px_minmax(0,1fr)] gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="space-y-2 pt-1">
              <Skeleton className="h-4 w-56 max-w-full rounded-full" />
              <Skeleton className="h-3 w-40 rounded-full" />
              <div className="flex flex-wrap gap-2 pt-1">
                <Skeleton className="h-7 w-44 rounded-md" />
                <Skeleton className="h-7 w-44 rounded-md" />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
