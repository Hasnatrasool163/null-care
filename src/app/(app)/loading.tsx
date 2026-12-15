import { Skeleton } from "@/components/ui/misc";

/** Fallback while a workspace route resolves: page title, toolbar row and a content card. */
export default function AppLoading() {
  return (
    <div className="space-y-5">
      <span role="status" className="sr-only">
        Loading workspace…
      </span>
      <div className="space-y-2">
        <Skeleton className="h-9 w-60 rounded-md" />
        <Skeleton className="h-4 w-72 max-w-full rounded-full" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-11 w-44 rounded-md" />
        <Skeleton className="h-11 w-36 rounded-md" />
      </div>
      <div className="surface divide-y">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4 p-4">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-3 w-56 max-w-full rounded-full" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
