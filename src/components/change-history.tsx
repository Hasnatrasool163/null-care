"use client";
import { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  Download,
  History as HistoryIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Appointment, ChangeLogEntry } from "@/shared/schemas/clinic";

export function exportRows(file: string, rows: string[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.download = file + ".csv";
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const zone = { timeZone: "Asia/Karachi" };

const ACTION = {
  CREATED: { icon: CalendarPlus, tone: "bg-accent text-accent-foreground" },
  RESCHEDULED: { icon: CalendarClock, tone: "bg-sun-soft text-sun-foreground" },
  CANCELLED: { icon: CalendarX2, tone: "bg-destructive/10 text-destructive" },
} as const;

export function ChangeHistory({
  visit,
  entries,
}: {
  visit: Appointment;
  entries: ChangeLogEntry[];
}) {
  const [action, setAction] = useState("");
  const [date, setDate] = useState("");
  const rows = entries.map((h) => ({
    id: h.id,
    action: h.action,
    at: h.at,
    label: h.label,
    source: h.byRole.toLowerCase(),
    before: h.oldDate ? h.oldDate + " " + h.oldTime : "—",
    after: h.newDate ? h.newDate + " " + h.newTime : "—",
  }));
  // Seed visits have no CREATED log. The oldest move retains their original slot.
  if (!entries.some((e) => e.action === "CREATED")) {
    const first = entries[0];
    rows.unshift({
      id: visit.id,
      action: "CREATED",
      at: visit.createdAt,
      label: "Demo appointment restored",
      source: "demo reset",
      before: "—",
      after:
        (first?.oldDate ?? visit.date) + " " + (first?.oldTime ?? visit.time),
    });
  }
  const visible = rows.filter(
    (r) =>
      (!action || action === r.action) &&
      (!date || new Date(r.at).toLocaleDateString("sv-SE", zone) === date),
  );
  const filtered = !!(action || date);
  const timestamp = (at: string) =>
    new Date(at).toLocaleString("en-GB", zone) + " PKT";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end">
        <label className="grid gap-1 text-xs font-medium sm:w-40">
          <span className="text-muted-foreground">Action</span>
          <select
            className="control w-full"
            aria-label="History action"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            <option value="">All actions</option>
            <option value="CREATED">Created</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium sm:w-44">
          <span className="text-muted-foreground">Change date (PKT)</span>
          <input
            className="control w-full"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <Button
          variant="outline"
          className="col-span-2 h-11 sm:col-span-1"
          disabled={!visible.length}
          onClick={() =>
            exportRows("history", [
              ["Changed", "Action", "Source", "Before", "After"],
              ...visible.map((r) => [
                timestamp(r.at),
                r.action,
                r.source,
                r.before,
                r.after,
              ]),
            ])
          }
        >
          <Download className="size-4" aria-hidden="true" />
          Export history CSV
        </Button>
      </div>

      {!visible.length ? (
        <div className="bg-muted/50 rounded-xl border border-dashed px-5 py-8 text-center">
          <HistoryIcon className="text-muted-foreground mx-auto size-6" aria-hidden="true" />
          <p className="mt-2 font-medium">No changes match these filters.</p>
          <p className="hint mt-1">Clear the action or date to see the full history.</p>
          {filtered && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setAction("");
                setDate("");
              }}
            >
              Show all changes
            </Button>
          )}
        </div>
      ) : (
        <ol className="relative space-y-5 before:absolute before:top-4 before:bottom-4 before:left-4 before:w-px before:bg-border">
          {visible.map((r, i) => {
            const meta = ACTION[r.action as keyof typeof ACTION] ?? ACTION.CREATED;
            const Icon = meta.icon;
            return (
              <li
                key={r.id}
                className="animate-page-in relative grid grid-cols-[32px_minmax(0,1fr)] gap-3"
                style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
              >
                <span
                  className={cn(
                    "ring-card relative grid size-8 place-items-center rounded-full ring-4",
                    meta.tone,
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-1">
                  <p className="text-sm font-medium">{r.label}</p>
                  <p className="hint mt-0.5 text-xs">
                    {timestamp(r.at)} · Source: {r.source}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="bg-muted text-muted-foreground time rounded-md px-2 py-1.5">
                      Before · {r.before}
                    </span>
                    <ArrowRight className="text-muted-foreground size-3.5" aria-hidden="true" />
                    <span className="bg-accent text-accent-foreground time rounded-md px-2 py-1.5 font-medium">
                      After · {r.after}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
