# Clinic internal interfaces (agreed between Backend, AI and Frontend engineers)

Contract types/zod: `src/shared/schemas/clinic.ts` (do not change without telling the lead).
Full product spec: `docs/CLINIC_AGENT_PROMPTS.md` (SHARED CONTEXT + prompt A/B).

## Ownership (no editing outside your area)
- Backend: `db/`, `scripts/`, `src/server/clinic/{clock,rules,planner,appointment.service,reset.service,clinic.repo}.ts`, `src/server/auth/*`, `src/app/api/**` EXCEPT `src/app/api/chat/**`, `src/lib/llm.ts` is AI's.
- AI: `src/server/clinic/ai/**`, `src/app/api/chat/**`, `src/lib/llm.ts`, `src/app/api/health/route.ts` (provider/key counts), `scripts/verify-ai.mjs`.
- Frontend: `src/app/**` pages/layouts (not api), `src/components/**`, `src/lib/clinic-api.ts`, `src/lib/clinic-mocks.ts`, styles, README.
- Nobody runs `git commit`/push; lead does. Nobody runs `npm install`. Don't run `next build` concurrently with others (use `npx tsc --noEmit`; lead runs the build).

## Server API the Backend engineer MUST export (AI engineer codes against these signatures)

```ts
// src/server/clinic/clock.ts
clinicToday(): string            // "2026-12-15" from env CLINIC_TODAY (only module reading env/time)
clinicNowTime(): string          // "09:00"
dateLabel(date: string): string  // "Thu 17 Dec 2026"
longDateLabel(date: string): string // "Thursday 17 December 2026"
slotLabel(date: string, time: string): string // "Fri 18 Dec 2026, 11:30"
isPast(date: string, time: string): boolean   // strictly: slot must be > now
weekdayOf(date: string): number  // 1=Mon..7=Sun
buildCalendar(days?: number): { date: string; weekday: string; labels: string[] }[]
 // labels e.g. ["today"], ["tomorrow","kal"], ["day after tomorrow","parson"], ["Friday"], ["next Monday"]
calendarLines(days?: number): string[]  // ready-made prompt lines "2026-12-18 Friday (Friday)"

// src/server/clinic/clinic.repo.ts (all SQL here)
listDoctors(): Promise<Doctor[]>
getDoctor(id): Promise<Doctor|null>
findDoctorByName(text): Promise<Doctor|null>      // fuzzy: "Dr Nadia", "nadia", "kashif mir"
doctorsBySpeciality(s: "GENERAL"|"DENTIST"|"PAEDIATRICIAN"): Promise<Doctor[]>
listAppointmentsForPatient(patientId, opts?:{status?}): Promise<Appointment[]>   // sorted date,time
takenTimes(doctorId, date): Promise<Set<string>>   // BOOKED times "HH:MM"

// src/server/clinic/planner.ts  (session patient passed explicitly; returns contract ProposeResult)
type SessionUser = { id: string; name: string; role: Role };
planBook(user, {doctorId, date, time, reason?, bookedFor?}): Promise<ProposeResult>
planReschedule(user, {appointmentId, date?, time?}): Promise<ProposeResult>   // keeps doctor; missing time => keep old time; missing date => keep old date
planCancel(user, {appointmentId}): Promise<ProposeResult>
// REJECTED.message is a short plain English fact line (ReasonCode already carries meaning);
// the AI layer re-renders it with bilingual templates. options = SlotOption[] (<=4).

// src/server/clinic/appointment.service.ts
confirmPending(user, pendingId): Promise<ConfirmResult>   // idempotent; 404-style AppError if not owner
declinePending(user, pendingId): Promise<DeclineResult>
getPendingForUser(userId): Promise<{id: string; kind; summary: string; card: ConfirmationCard} | null>  // latest PENDING, not expired
// confirm/decline ALSO append an assistant ChatMessage row to chat_messages and update stored card state.

// src/server/clinic/chat.repo.ts  (Backend creates table; AI owns usage but repo lives here)
saveChatMessage(userId, msg: Omit<ChatMessage,"id"|"createdAt">): Promise<ChatMessage>
listChatMessages(userId, limit?): Promise<ChatMessage[]>   // card.state joined from pending_actions
// src/server/clinic/rules.ts (pure): validateSlot(doctor,date,time): ReasonCode|null, normalizeTime(...), nearestAlternatives(...)
```

Errors: reuse starter `AppError`/http helpers; business outcomes are `ok:true` with a status field.
IDs are uuid strings. Dates are strings; never JS Date for appointment times.

## Frontend -> API mapping
See "REST" list in the spec. Frontend calls only through `src/lib/clinic-api.ts`.

## Waitlist and in-app notification workflow

- `GET /api/waitlist` returns the signed-in patient's active exact-slot requests and whether an offer is reserved.
- `POST /api/waitlist` joins or leaves a request. A request is accepted only while another patient has that doctor/time slot booked.
- `GET /api/waitlist/offers` returns this patient's live offers. `POST /api/waitlist/offers/:id` with `{ action: "DECLINE" }` releases the reservation and advances the FIFO queue.
- Accepting an offer goes through `POST /api/appointments/propose` with the offer id, then the existing confirm/decline flow. Confirmation atomically claims the reserved slot and completes the request; declining releases the offer.
- `GET /api/waitlist/manage` is reception-wide or limited to the signed-in doctor's schedule. The matching `POST` supports removing a request and offering an open slot to the next eligible patient.
- `GET /api/notifications` returns the signed-in user's feed and unread count. `PATCH /api/notifications/:id` marks one item read; `POST /api/notifications` with `{ all: true }` marks all read.
- Migration 007 adds request lifecycle state, expiring single-recipient offers, and role-scoped in-app notifications. Offers expire after 10 minutes. Reads and mutations process expiry and advance the queue, so no external email/push vendor or scheduled worker is required.
- Booking checks treat an active offer as a reserved slot. Reception/doctor schedule views and the patient picker show the hold without disclosing who received it.

