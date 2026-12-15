"use client";
import { useEffect, useId } from "react";

/**
 * Tiny registry of "this screen has input the user hasn't sent or saved".
 * Log out and page unload ask before throwing it away.
 */
const dirty = new Map<string, string>();

export function useUnsaved(when: boolean, what: string) {
  const id = useId();
  useEffect(() => {
    if (when) dirty.set(id, what);
    else dirty.delete(id);
    return () => {
      dirty.delete(id);
    };
  }, [id, when, what]);
}

export function unsavedWork(): string[] {
  return [...new Set(dirty.values())];
}

export function useBeforeUnloadGuard() {
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);
}
