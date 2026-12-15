import { useState } from "react";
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
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.download = file + ".csv";
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const zone = { timeZone: "Asia/Karachi" };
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
  const timestamp = (at: string) =>
    new Date(at).toLocaleString("en-GB", zone) + " PKT";
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <select
          className="control"
          aria-label="History action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        >
          <option value="">All actions</option>
          <option value="CREATED">Created</option>
          <option value="RESCHEDULED">Rescheduled</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <label className="hint">
          Change date (PKT)
          <input
            className="control block"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button
          className="action"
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
          Export history CSV
        </button>
      </div>
      {!visible.length && <p className="hint">No matching changes.</p>}
      {visible.map((r) => (
        <div key={r.id} className="border-primary mb-3 border-l-2 px-4 text-sm">
          <p>{r.label}</p>
          <p className="hint">
            {timestamp(r.at)} · Source: {r.source}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="tag bg-muted">Before · {r.before}</span>
            <span className="tag">After · {r.after}</span>
          </div>
        </div>
      ))}
    </>
  );
}
