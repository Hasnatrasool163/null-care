import * as React from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const Spinner = ({ className }: { className?: string }) => (
  <LoaderCircle aria-hidden="true" className={cn("h-4 w-4 animate-spin", className)} />
);

/** Shape placeholder. Size it exactly like the thing it stands in for. */
export const Skeleton = ({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) => <div aria-hidden="true" style={style} className={cn("shimmer rounded-md", className)} />;

export const Badge = ({ className, ...p }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("tag", className)} {...p} />
);

export const Kbd = ({ className, ...p }: React.HTMLAttributes<HTMLElement>) => (
  <kbd
    className={cn(
      "bg-card text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 font-mono text-[11px]",
      className,
    )}
    {...p}
  />
);

/** Live dot: "this data refreshes by itself". */
export function LiveDot({ className, tone = "primary" }: { className?: string; tone?: "primary" | "sun" }) {
  return (
    <span aria-hidden="true" className={cn("relative inline-flex size-2", className)}>
      <span
        className={cn(
          "absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping",
          tone === "sun" ? "bg-sun" : "bg-primary",
        )}
      />
      <span className={cn("relative size-2 rounded-full", tone === "sun" ? "bg-sun" : "bg-primary")} />
    </span>
  );
}

/** Initials avatar used for doctors and people. */
export function Monogram({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const letters = name
    .replace(/^Dr\.?\s*/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-accent text-accent-foreground font-display inline-grid size-10 shrink-0 place-items-center rounded-full text-sm font-medium",
        className,
      )}
    >
      {letters}
    </span>
  );
}
