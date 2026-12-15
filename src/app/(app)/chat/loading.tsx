import { ChatSkeleton, DoctorsSkeleton, VisitsSkeleton } from "@/components/clinic";
import { Skeleton } from "@/components/ui/misc";

/** Mirrors <Patient>: mobile tab bar, chat card (header, log, composer) and the appointments aside. */
export default function ChatLoading() {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)] lg:gap-6">
      <span role="status" className="sr-only">
        Loading your booking assistant…
      </span>
      <div className="bg-muted grid shrink-0 grid-cols-2 gap-1 rounded-lg p-1 lg:hidden">
        <Skeleton className="bg-card h-10 rounded-md" />
        <div className="h-10" />
      </div>
      <section className="surface flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b px-3 py-3 sm:px-6 sm:py-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-5 w-40 rounded-full" />
            <Skeleton className="h-3 w-52 rounded-full" />
          </div>
          <Skeleton className="hidden h-9 w-32 rounded-md sm:block" />
        </div>
        <div className="paper-grid min-h-0 flex-1 overflow-hidden px-3 py-5 sm:px-6">
          <ChatSkeleton />
        </div>
        <div className="px-3 pt-2 pb-3 sm:px-6 sm:pb-5">
          <div className="bg-card flex items-end gap-1.5 rounded-2xl border p-1.5">
            <Skeleton className="h-11 flex-1 rounded-xl" />
            <Skeleton className="size-11 rounded-xl" />
            <Skeleton className="size-11 rounded-xl" />
          </div>
          <Skeleton className="mt-2 h-3 w-2/3 rounded-full" />
        </div>
      </section>
      <aside className="hidden min-h-0 space-y-6 overflow-hidden lg:block">
        <div>
          <div className="mb-3 flex items-end justify-between">
            <div className="space-y-1.5">
              <Skeleton className="h-7 w-44 rounded-md" />
              <Skeleton className="h-3 w-32 rounded-full" />
            </div>
            <Skeleton className="h-9 w-16 rounded-md" />
          </div>
          <VisitsSkeleton />
        </div>
        <div className="surface p-5">
          <Skeleton className="h-6 w-32 rounded-md" />
          <div className="mt-2">
            <DoctorsSkeleton />
          </div>
        </div>
      </aside>
    </div>
  );
}
