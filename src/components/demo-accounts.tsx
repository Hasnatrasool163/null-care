"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
export const groups = {
  Patients: ["Bilal Hassan", "Usama Tariq", "Rabia Anwar", "Hira Siddiqui"],
  Reception: ["Reception"],
  Doctors: ["Nadia Rehman", "Kashif Mir", "Amna Farooq"],
};
export function emailOf(name: string) {
  return name.split(" ")[0].toLowerCase() + "@shifacare.example";
}
export function DemoAccounts({ fill }: { fill: (email: string) => void }) {
  const [group, set] = useState<keyof typeof groups>("Patients");
  return (
    <section className="mt-6 border-t pt-5">
      <h2 className="font-semibold">Demo accounts</h2>
      <p className="hint mt-1">Choose an account to fill in both fields.</p>
      <div className="bg-muted my-3 flex rounded-xl p-1">
        {(Object.keys(groups) as (keyof typeof groups)[]).map((g) => (
          <button
            key={g}
            aria-pressed={group === g}
            onClick={() => set(g)}
            className="aria-pressed:text-primary min-h-9 flex-1 rounded-lg text-sm font-medium aria-pressed:bg-white aria-pressed:shadow-sm"
          >
            {g}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {groups[group].map((name) => (
          <button
            key={name}
            className="action min-w-0 justify-between px-2 py-2 text-left"
            onClick={() => fill(emailOf(name))}
          >
            <span className="min-w-0">
              {name}
              <small className="hint block truncate text-[11px]">
                {emailOf(name)}
              </small>
            </span>
            <ArrowUpRight
              size={14}
              className="text-primary hidden shrink-0 sm:block"
            />
          </button>
        ))}
      </div>
    </section>
  );
}
