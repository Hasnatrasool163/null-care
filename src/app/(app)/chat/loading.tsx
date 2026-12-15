import { ChatSkeleton, DoctorsSkeleton, VisitsSkeleton } from "@/components/clinic";
import { Skeleton } from "@/components/ui/misc";

export default function ChatLoading() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-5 lg:flex-row">
      <section className="surface flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-6 sm:py-5">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-36 rounded-full" />
            <Skeleton className="h-3 w-48 rounded-full" />
          </div>
        </div>
        <div className="flex-1 overflow-hidden px-4 py-5 sm:px-7">
          <ChatSkeleton />
        </div>
        <div className="border-t p-4">
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </section>
      <aside className="hidden w-[360px] shrink-0 space-y-4 lg:block">
        <div className="surface p-5">
          <Skeleton className="h-5 w-36 rounded-full" />
          <VisitsSkeleton />
        </div>
        <div className="surface p-5">
          <Skeleton className="h-5 w-28 rounded-full" />
          <DoctorsSkeleton />
        </div>
      </aside>
    </div>
  );
}
