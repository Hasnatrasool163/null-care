import { Skeleton } from "@/components/ui/misc";

export default function ScheduleLoading() {
  return (
    <div className="space-y-5 pb-8">
      <header className="space-y-2 py-3">
        <Skeleton className="h-8 w-40 rounded-xl" />
        <Skeleton className="h-4 w-48 rounded-full" />
      </header>
      {[0, 1].map((card) => (
        <section key={card} className="surface">
          <div className="p-5">
            <Skeleton className="h-6 w-52 rounded-full" />
          </div>
          {[0, 1].map((row) => (
            <div key={row} className="flex flex-wrap items-center gap-4 border-t p-5">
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
