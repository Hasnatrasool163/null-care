import { Check, LoaderCircle, MessageCircleMore } from "lucide-react";

export function AssistantActivity({
  progress,
  slow,
  steps,
}: {
  progress: string;
  slow: boolean;
  steps: string[];
}) {
  const items = steps.filter((s) => s !== progress);
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {progress && (
        <div className="border-primary/15 bg-accent text-accent-foreground mx-3 mt-2 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm sm:mx-5">
          <LoaderCircle size={18} className="mt-0.5 shrink-0 animate-spin" />
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap gap-x-3 text-xs">
              {items.slice(-2).map((s) => (
                <span key={s} className="lineup gap-1">
                  <Check size={13} />
                  {s}
                </span>
              ))}
            </div>
            <div className="font-medium">{progress}</div>
            {slow && (
              <div className="mt-1 text-xs">
                This is taking longer than usual. You can keep typing.
              </div>
            )}
          </div>
          <MessageCircleMore className="shrink-0 animate-pulse" size={19} />
        </div>
      )}
    </div>
  );
}
