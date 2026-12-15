import { Skeleton } from "@/components/ui/misc";

export default function AppLoading() {
  return (
    <div role="status" className="space-y-5 py-2">
      <span className="sr-only">Loading workspace…</span>
      <div className="space-y-2">
        <Skeleton className="h-8 w-56 rounded-xl" />
        <Skeleton className="h-4 w-72 rounded-full" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="surface space-y-4 p-6">
          <Skeleton className="h-6 w-44 rounded-full" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
        <div className="surface space-y-4 p-6">
          <Skeleton className="h-6 w-36 rounded-full" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
