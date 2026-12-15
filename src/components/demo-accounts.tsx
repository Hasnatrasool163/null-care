"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Monogram } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export const groups = {
  Patients: ["Bilal Hassan", "Usama Tariq", "Rabia Anwar", "Hira Siddiqui"],
  Reception: ["Reception"],
  Doctors: ["Nadia Rehman", "Kashif Mir", "Amna Farooq"],
};
const NOTES: Record<string, string> = {
  "Bilal Hassan": "Has a Thursday visit",
  "Usama Tariq": "Has a Wednesday visit",
  "Rabia Anwar": "Booked for her child",
  "Hira Siddiqui": "No visits yet",
  Reception: "Whole clinic board",
  "Nadia Rehman": "General Physician",
  "Kashif Mir": "Dentist",
  "Amna Farooq": "Paediatrician",
};
export function emailOf(name: string) {
  return name.split(" ")[0].toLowerCase() + "@shifacare.example";
}

export function DemoAccounts({ fill }: { fill: (email: string) => void }) {
  const [group, set] = useState<keyof typeof groups>("Patients");
  const [picked, pick] = useState("");
  return (
    <section className="mt-8 border-t pt-6" aria-labelledby="demo-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="demo-title" className="font-display text-lg font-medium">
          Demo accounts
        </h2>
        <p className="text-muted-foreground text-xs">
          Password for all: <span className="time text-foreground">Demo123!</span>
        </p>
      </div>
      <p className="text-muted-foreground mt-1 text-sm">
        Choose an account to fill in both fields.
      </p>
      <div
        role="group"
        aria-label="Account type"
        className="bg-muted mt-4 grid grid-cols-3 gap-1 rounded-lg p-1"
      >
        {(Object.keys(groups) as (keyof typeof groups)[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={group === g}
            onClick={() => set(g)}
            className="text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-elev-1 min-h-9 rounded-md text-sm font-medium transition-colors"
          >
            {g}
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {groups[group].map((name) => {
          const on = picked === name;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              className={cn(
                "group bg-card hover:border-primary/45 flex min-w-0 items-center gap-3 rounded-lg border p-2.5 text-left transition-colors",
                on && "border-primary ring-primary/15 ring-[3px]",
              )}
              onClick={() => {
                pick(name);
                fill(emailOf(name));
              }}
            >
              <Monogram name={name} className="size-9 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{name}</span>
                <span className="text-muted-foreground block truncate text-[11px]">
                  {emailOf(name)}
                </span>
                <span className="text-muted-foreground/80 block truncate text-[11px]">
                  {NOTES[name]}
                </span>
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="text-primary size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
