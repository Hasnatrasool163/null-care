import { ScheduleSkeleton } from "@/components/clinic";
import { Skeleton } from "@/components/ui/misc";

export default function ScheduleLoading() {
  return (
    <div className="space-y-5 pb-8">
      <header className="space-y-2 py-3">
        <Skeleton className="h-8 w-40 rounded-xl" />
        <Skeleton className="h-4 w-48 rounded-full" />
      </header>
      <ScheduleSkeleton />
    </div>
  );
}
