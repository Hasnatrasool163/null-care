import { api } from "@/lib/api-client";
import type {
  Appointment,
  AppointmentFilter,
  ChangeLogEntry,
  ChatMessage,
  ChatStreamEvent,
  ClinicInfo,
  ConfirmResult,
  DeclineResult,
  ProposeRequest,
  ProposeResult,
  SlotsResponse,
} from "@/shared/schemas/clinic";
import * as mocks from "@/lib/clinic-mocks";

/**
 * The ONLY module screens use to talk to the clinic backend.
 * Set NEXT_PUBLIC_USE_MOCKS=true to run the UI against in-memory fixtures (no API/DB needed).
 */
export const USE_MOCKS =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_USE_MOCKS === "true";

function qs(params: Record<string, string | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  const out = s.toString();
  return out ? `?${out}` : "";
}

export function getClinicInfo(): Promise<ClinicInfo> {
  if (USE_MOCKS) return mocks.getClinicInfo();
  return api<ClinicInfo>("/api/clinic/info");
}

export function listAppointments(
  filter: AppointmentFilter = {},
): Promise<Appointment[]> {
  if (USE_MOCKS) return mocks.listAppointments(filter);
  return api<Appointment[]>(
    `/api/appointments${qs({ doctorId: filter.doctorId, date: filter.date, status: filter.status })}`,
  );
}

export function getAppointmentHistory(id: string): Promise<ChangeLogEntry[]> {
  if (USE_MOCKS) return mocks.getAppointmentHistory(id);
  return api<ChangeLogEntry[]>(`/api/appointments/${id}/history`);
}

export function getSlots(
  doctorId: string,
  date: string,
): Promise<SlotsResponse> {
  if (USE_MOCKS) return mocks.getSlots(doctorId, date);
  return api<SlotsResponse>(`/api/slots${qs({ doctorId, date })}`);
}

export function proposeChange(req: ProposeRequest): Promise<ProposeResult> {
  if (USE_MOCKS) return mocks.propose(req);
  return api<ProposeResult>("/api/appointments/propose", {
    method: "POST",
    body: req,
  });
}

export function confirmPending(pendingId: string): Promise<ConfirmResult> {
  if (USE_MOCKS) return mocks.confirm(pendingId);
  return api<ConfirmResult>(`/api/pending/${pendingId}/confirm`, {
    method: "POST",
    body: {},
  });
}

export function declinePending(pendingId: string): Promise<DeclineResult> {
  if (USE_MOCKS) return mocks.decline(pendingId);
  return api<DeclineResult>(`/api/pending/${pendingId}/decline`, {
    method: "POST",
    body: {},
  });
}

export function getChatHistory(): Promise<ChatMessage[]> {
  if (USE_MOCKS) return mocks.getChatHistory();
  return api<ChatMessage[]>("/api/chat/history");
}

export function resetDemoData(): Promise<unknown> {
  if (USE_MOCKS) return mocks.reset();
  return api<unknown>("/api/admin/reset", { method: "POST", body: {} });
}

/** Downloads the .ics file for an appointment. Throws Error with a readable message on failure. */
export async function downloadCalendar(appt: Appointment): Promise<void> {
  let blob: Blob;
  if (USE_MOCKS) {
    blob = new Blob([mocks.icsFor(appt)], { type: "text/calendar" });
  } else {
    const res = await fetch(`/api/appointments/${appt.id}/calendar.ics`);
    if (!res.ok) throw new Error("Could not download the calendar file.");
    blob = await res.blob();
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `shifacare-${appt.date}-${appt.time.replace(":", "")}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sends a chat message and reads the NDJSON stream, calling `onEvent` per line.
 * Never throws for server/network problems: yields an `error` event instead,
 * so the UI always has something plain to show.
 */
export async function streamChat(
  message: string,
  onEvent: (e: ChatStreamEvent) => void | Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  if (USE_MOCKS) return mocks.streamChat(message, onEvent);
  const fail = (text: string) =>
    onEvent({ type: "error", code: "AI_UNAVAILABLE", text });
  let res: Response;
  try {
    res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
      signal,
    });
  } catch {
    return void (await fail(
      "Could not reach the server. Check your connection. Check your appointments before retrying.",
    ));
  }
  if (!res.ok || !res.body) {
    const json = await res.json().catch(() => null);
    const text =
      res.status === 429
        ? "You are sending messages too quickly. Please wait a moment and try again."
        : ((json?.error?.message as string | undefined) ??
          "Something went wrong. Check your appointments before retrying. Please try again.");
    return void (await onEvent({
      type: "error",
      code: res.status === 429 ? "RATE_LIMITED" : "BAD_REQUEST",
      text,
    }));
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let gotFinal = false;
  const handle = async (line: string) => {
    const t = line.trim();
    if (!t) return;
    try {
      const ev = JSON.parse(t) as ChatStreamEvent;
      if (ev.type === "message" || ev.type === "error") gotFinal = true;
      await onEvent(ev);
    } catch {
      /* ignore malformed line */
    }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 1);
        await handle(line);
      }
    }
    buf += decoder.decode();
    await handle(buf);
  } catch {
    if (!gotFinal)
      await fail(
        "The connection was interrupted. Check your appointments before retrying. Please try again.",
      );
    return;
  }
  if (!gotFinal)
    await fail(
      "The assistant did not finish its reply. Check your appointments before retrying. Please try again.",
    );
}
