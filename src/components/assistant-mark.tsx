import { cn } from "@/lib/utils";

/**
 * The assistant's face: a tiny 2×2 slot grid (from the logo) where one slot is
 * booked. While thinking, the booked slot hops between cells.
 */
export function AssistantMark({ thinking = false, className }: { thinking?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-ink grid size-8 shrink-0 grid-cols-2 gap-[3px] rounded-full p-[8px]",
        thinking && "assistant-thinking",
        className,
      )}
    >
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={cn("rounded-[2px]", i === 3 ? "bg-primary dark:bg-primary" : "bg-background/85")} />
      ))}
    </span>
  );
}
