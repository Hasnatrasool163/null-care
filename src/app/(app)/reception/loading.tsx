import { TableSkeleton } from "@/components/clinic";
import { Skeleton } from "@/components/ui/misc";

export default function ReceptionLoading() {
  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4 py-3">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44 rounded-xl" />
          <Skeleton className="h-4 w-64 rounded-full" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </header>
      <TableSkeleton />
    </div>
  );
}
