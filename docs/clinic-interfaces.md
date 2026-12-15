# Clinic internal interfaces (agreed between Backend, AI and Frontend engineers)

Contract types/zod: `src/shared/schemas/clinic.ts` (do not change without telling the lead).
Full product spec: `C:/Users/HF/.gemini/antigravity/brain/3d893059-da37-4c3a-94d5-3a02632cde69/.user_uploaded/media_1797312139567_a7f934e2.md` (SHARED CONTEXT + prompt A/B).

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
