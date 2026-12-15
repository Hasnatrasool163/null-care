"use client";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { RefObject } from "react";

if (typeof window !== "undefined") gsap.registerPlugin(useGSAP, ScrollTrigger);

export { gsap, ScrollTrigger, useGSAP };

export const EASE = "power3.out";
export const reduced = () =>
  typeof window === "undefined" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Reveal every `[data-reveal]` element inside `scope` with a short rise + fade,
 * staggered in document order. Elements are hidden by CSS only when motion is
 * allowed (`.js-motion`), so reduced-motion users and no-JS never see blank UI.
 */
export function useReveal(
  scope: RefObject<HTMLElement | null>,
  deps: unknown[] = [],
  opts: { stagger?: number; y?: number; delay?: number } = {},
) {
  useGSAP(
    () => {
      const els = gsap.utils.toArray<HTMLElement>("[data-reveal]", scope.current);
      if (!els.length) return;
      if (reduced()) {
        gsap.set(els, { autoAlpha: 1 });
        return;
      }
      gsap.fromTo(
        els,
        { autoAlpha: 0, y: opts.y ?? 14 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.6,
          ease: EASE,
          stagger: opts.stagger ?? 0.06,
          delay: opts.delay ?? 0,
          clearProps: "transform",
        },
      );
    },
    { scope, dependencies: deps },
  );
}

/** Same as useReveal, but each `[data-reveal]` animates when it scrolls into view. */
export function useScrollReveal(scope: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const els = gsap.utils.toArray<HTMLElement>("[data-reveal]", scope.current);
      if (reduced()) {
        gsap.set(els, { autoAlpha: 1 });
        return;
      }
      ScrollTrigger.batch(els, {
        start: "top 88%",
        once: true,
        onEnter: (batch) =>
          gsap.fromTo(
            batch,
            { autoAlpha: 0, y: 22 },
            { autoAlpha: 1, y: 0, duration: 0.75, ease: EASE, stagger: 0.08, clearProps: "transform" },
          ),
      });
    },
    { scope },
  );
}
