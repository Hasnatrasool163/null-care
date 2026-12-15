"use client";
import { useRef } from "react";
import { Check } from "lucide-react";
import { gsap, reduced, useGSAP } from "@/lib/motion";
import { AssistantMark } from "./assistant-mark";

/**
 * The single inline status bubble. Driven only by real events from the server;
 * steps that are done get a tick, the current one types along. Announced politely
 * on each stage change (never per second).
 */
export function AssistantActivity({
  progress,
  slow,
  steps,
}: {
  progress: string;
  slow: boolean;
  steps: string[];
}) {
  const done = steps.filter((s) => s !== progress).slice(-3);
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!progress || reduced()) return;
      gsap.fromTo(".activity-now", { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power2.out" });
    },
    { scope: root, dependencies: [progress] },
  );
  return (
    <div ref={root} role="status" aria-live="polite" aria-atomic="true" className="px-3 sm:px-6">
      {progress && (
        <div className="animate-page-in flex items-start gap-3 pt-3">
          <AssistantMark thinking />
          <div className="bg-card shadow-elev-2 min-w-0 flex-1 rounded-2xl rounded-tl-md border px-4 py-3 sm:max-w-[34rem] sm:flex-none">
            {!!done.length && (
              <ol className="mb-1.5 space-y-1">
                {done.map((s) => (
                  <li key={s} className="text-muted-foreground flex items-center gap-1.5 text-xs">
                    <Check size={12} className="text-success shrink-0" aria-hidden="true" />
                    <span className="truncate">{s.replace(/(\.{3}|…)$/, "")}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="activity-now flex items-center gap-2 text-sm font-medium">
              <span className="min-w-0">{progress}</span>
              <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="bg-primary animate-breathe size-1.5 rounded-full"
                    style={{ animationDelay: `${i * 180}ms` }}
                  />
                ))}
              </span>
            </p>
            {slow && (
              <p className="text-sun-foreground bg-sun-soft mt-2 rounded-md px-2 py-1 text-xs">
                This is taking longer than usual. You can keep typing your next message.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
