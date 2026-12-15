<p align="center">
  <img src="public/logo.svg" alt="ShifaCare emblem" width="72" height="72" />
</p>

# ShifaCare — AI Clinic Booking Assistant

AI-powered appointment booking, rescheduling, and schedule management assistant for **ShifaCare Family Clinic, Islamabad** (fictional), built with Next.js App Router, TypeScript, Tailwind CSS v4, and PostgreSQL.

- **Live Demo**: https://null-stack-20.vercel.app/
- **Demo Video**: https://drive.google.com/file/d/1IL7fUPYra83wgnUqrNZqFqZ5QVioLOkp/view?usp=sharing
- **Repository**: https://github.com/Hasnatrasool163/null-stack-2.0
- **Team**: **Null Stack**
- **Members**: Muhammad Hasnat, Hamad Jamil

---

## ✨ Features

- 💬 **Natural-Language Patient Chat (`/chat`)**: Book, reschedule, cancel, or inspect appointments in plain **English** and **Roman Urdu** (e.g., *"parson busy hoon, Friday kar do"*), with persistent chat history across page refreshes.
- ⚡ **Live Streaming Status & Confirmation Cards**: Streams real-time progress updates (e.g., *"Checking Dr. Nadia's availability on Friday 18 December 2026..."*) and renders a structured **Confirmation Card** (Current vs. New details) — nothing is saved until the patient clicks **Confirm** or replies *"yes"* / *"haan"*.
- 🧭 **Structured "Understood as" Chips**: Displays the resolved doctor, date, time, and retained time directly on replies with zero extra AI calls.
- 📋 **Booking Without Chat**: Book or change appointments directly from *My appointments* without using chat (plus quick shortcuts that prefill chat), with full review-and-confirm safety before saving.
- ⏳ **Slot Waitlist with Reserved Offers**: Join or leave a first-come-first-served waitlist for an exact taken slot. When it frees up, the next patient gets a 10-minute reserved offer to accept (through the usual confirmation) or decline; declines and expiries roll over to the next request. Reception manages all requests, doctors see demand for their own slots, and in-app notifications keep each role informed. Reset clears the waitlist.
- 🛡️ **DB-Enforced Double-Booking Prevention**: PostgreSQL partial unique index on `(doctor_id, appt_date, appt_time) WHERE status = 'BOOKED'` prevents concurrent double-bookings; rejected or taken slots automatically return up to 4 nearest free alternative slot buttons.
- 🚨 **Deterministic Safety & Privacy Guards**:
  - **Emergency Detection**: Chest pain, breathing difficulty, severe bleeding, etc. immediately instruct the patient to call **1122** (`tel:1122`) or visit the nearest emergency department — no booking created, zero AI quota spent.
  - **Strict Tenant Privacy**: Prompt-injection / cross-patient queries are blocked deterministically and structurally (AI context only receives the logged-in patient's own data).
  - **Medical Advice Guard**: Refuses diagnosis or medication advice and offers to book the appropriate doctor instead.
- 🏥 **Reception Dashboard (`/reception`)**:
  - Live appointments table with doctor, date, and status filters, CSV export, and 20s auto-refresh.
  - **Change History Drawer**: Full audit trail per appointment (e.g., *"Rescheduled from Thu 17 Dec 11:00 by patient"*), with filters by action and date (Pakistan time), before/after inspection, and CSV export.
  - **Day Schedule View**: Visual per-doctor 30-minute slot grid showing free vs. booked slots so freed times are immediately visible.
  - **Reset Demo Data**: One-click transactional reset restoring the exact 3 seeded appointments and clearing chats/logs in under 2 seconds.
- 👨‍⚕️ **Doctor Schedule View (`/schedule`)**: Read-only view of each doctor's own appointments grouped by date.
- ⏳ **Complete in-app Waitlist**: Patients join an exact booked slot, review a visible checklist and active requests, and get a single 10-minute reserved offer in the notification center when an opening occurs. Acceptance uses the ordinary appointment confirmation card. Decline, expiry, and another booking advance the FIFO queue. Reception sees and manages clinic-wide requests; doctors see their own schedule's demand. Slot holds, offer history, notifications, and reset behavior are database-backed.
- 🔔 **In-app notifications**: A role-aware notification center shows patient offers and status changes, plus new requests and offer activity to reception and the assigned doctor. The feed refreshes while the app is open; no external email or push service is used.
- 📅 **Add to Calendar (`.ics`)**: One-click RFC 5545 calendar download with `Asia/Karachi` timezone and a 1-day `VALARM` reminder.
- 🎙️ **Voice Dictation & Responsive UI**: Optional English dictation in the composer (requires microphone permission and may send audio to the browser’s speech service), editable transcripts, mobile-friendly tabbed layout down to `360px`, and accessible `aria-live` status updates.

---

## 📸 Screenshots

### Landing Page (`/`)
![ShifaCare landing page](docs/screenshots/01-landing.png)

### Login & Demo Accounts (`/login`)
![Login page with demo accounts](docs/screenshots/02-login.png)

### Patient AI Booking Assistant (`/chat`)
![Patient AI booking assistant and appointments](docs/screenshots/03-patient-chat.png)

### Reception Dashboard — Appointments Table (`/reception`)
![Reception dashboard appointments table](docs/screenshots/04-reception-table.png)

### Reception Dashboard — Day Schedule Grid (`/reception`)
![Reception day schedule slot grid](docs/screenshots/05-reception-day-schedule.png)

### Doctor Read-Only Schedule (`/schedule`)
![Doctor read-only schedule](docs/screenshots/06-doctor-schedule.png)

---

## 🔑 Demo Accounts & Seeded Schedule

All 8 seeded accounts share the password **`Demo123!`** (sign-up is disabled; emails are lowercase).

| Role | Email | Password | Name / Access |
|---|---|---|---|
| **Reception** | `reception@shifacare.example` | `Demo123!` | Reception Admin — all appointments, day slot grid, change history, Reset demo data (`/reception`) |
| **Patient** | `bilal@shifacare.example` | `Demo123!` | Bilal Hassan — has 1 seeded appointment with Dr. Nadia (`/chat`) |
| **Patient** | `usama@shifacare.example` | `Demo123!` | Usama Tariq — has 1 seeded appointment with Dr. Kashif (`/chat`) |
| **Patient** | `rabia@shifacare.example` | `Demo123!` | Rabia Anwar — has 1 seeded child appointment with Dr. Amna (`/chat`) |
| **Patient** | `hira@shifacare.example` | `Demo123!` | Hira Siddiqui — no initial appointments; ideal for testing new bookings & conflicts (`/chat`) |
| **Doctor** | `nadia@shifacare.example` | `Demo123!` | Dr. Nadia Rehman — read-only own schedule (`/schedule`) |
| **Doctor** | `kashif@shifacare.example` | `Demo123!` | Dr. Kashif Mir — read-only own schedule (`/schedule`) |
| **Doctor** | `amna@shifacare.example` | `Demo123!` | Dr. Amna Farooq — read-only own schedule (`/schedule`) |

### 🩺 Clinic Doctors & Working Hours

Slots are **30 minutes** (closed Saturday & Sunday). The last bookable slot starts 30 minutes before closing.

| Doctor | Speciality | Working Days | Hours | Bookable Slots |
|---|---|---|---|---|
| **Dr. Nadia Rehman** | General Physician | Mon–Fri | 10:00–13:00 | `10:00` … `12:30` |
| **Dr. Kashif Mir** | Dentist | Mon, Wed, Fri | 15:00–18:00 | `15:00` … `17:30` |
| **Dr. Amna Farooq** | Paediatrician (children) | Tue, Thu | 11:00–14:00 | `11:00` … `13:30` |

### 📌 Seeded Appointments (3 Total)

1. **Bilal Hassan** → **Dr. Nadia Rehman** — Thu `2026-12-17` at `11:00` (`BOOKED`)
2. **Usama Tariq** → **Dr. Kashif Mir** — Wed `2026-12-16` at `16:00` (`BOOKED`)
3. **Rabia Anwar** (for child, *"Child check-up"*) → **Dr. Amna Farooq** — Thu `2026-12-17` at `11:00` (`BOOKED`)

### 🕒 Fixed Clinic Clock

Clinic "now" is pinned to **Tuesday, 15 December 2026 at 09:00 (`Asia/Karachi`)** via `CLINIC_TODAY=2026-12-15` and `CLINIC_NOW_TIME=09:00` (read exclusively in `src/server/clinic/clock.ts`). Only slots strictly after `09:00` are bookable.

---

## 🏗️ Architecture

**Key Design Rule**: The AI model **only** extracts structured JSON intent (`IntentSchema`). All availability checks, slot-grid validation, double-booking prevention, and database writes are performed by deterministic backend rules and PostgreSQL constraints. Patient-facing replies are rendered from deterministic English and Roman Urdu templates populated with database facts.

- **Stack**: Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, PostgreSQL (`pg` raw SQL + plain-SQL migrations in `db/migrations/`), Zod v4, TanStack Query, OpenAI-compatible SDK (`src/lib/llm.ts` with OpenRouter primary + Gemini fallback and multi-key rotation).
- **Contract & Docs**: Shared types and Zod schemas live in [`src/shared/schemas/clinic.ts`](src/shared/schemas/clinic.ts); internal module boundaries are in [`docs/clinic-interfaces.md`](docs/clinic-interfaces.md).

---

## 🚀 Setup, Run & Verification

### 1. Install & Configure

```bash
npm install
cp .env.example .env.local
```

Fill in `DATABASE_URL`, `SESSION_SECRET`, and at least one AI key (`OPENROUTER_API_KEYS` / `GEMINI_API_KEYS`) in `.env.local`.

### 2. Migrate & Seed Database

Create the configured PostgreSQL schema before migrating. Use a disposable database for resets and verification. They replace appointments and clear conversations.

```bash
npm run db:migrate      # applies db/migrations/*.sql in order
npm run db:seed         # seeds the 8 demo accounts and 3 doctors
npm run db:reset-demo   # resets appointments, chats, logs, and pending actions to the 3 seed rows
```

### 3. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000/login`. Select a demo account to fill the sign-in form. All three workspaces use authenticated clinic APIs. The appointment controls remain available if the AI provider is offline.

### 4. Verify & Build

```bash
npm run verify          # 132 API-level checks (0 AI quota): logins, rules, concurrency, privacy, .ics, reset
npm run verify:ai       # End-to-end /api/chat AI flow checks (uses AI quota; resets demo data afterwards)
npm run check           # TypeScript (tsc --noEmit) + ESLint + production build (next build)
```

### Browser regression test

Use a disposable PostgreSQL database with the default clinic date. The browser suite signs in as all eight users and resets the clinic at the beginning and end. It also tests the AI outage state when no providers are configured.

1. Install the optional test runner with `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium`.
2. Run the app with `npm run dev -- --port 3100`.
3. Run `RESET_LOCAL_CLINIC=yes node tests/clinic-browser.mjs`. Set `CHROMIUM_PATH` to use an existing Chromium executable.

---

## ⚙️ Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `DATABASE_SSL` | `"true"` for hosted TLS databases (e.g., Aiven), `"false"` for local Postgres |
| `DATABASE_SCHEMA` | PostgreSQL schema name (`clinic`) to isolate tables cleanly |
| `SESSION_SECRET` | Random 32+ byte secret for signing session JWT cookies |
| `CLINIC_TODAY` | Fixed clinic date (`2026-12-15`) |
| `CLINIC_NOW_TIME` | Fixed clinic time (`09:00`) |
| `LLM_PROVIDER_ORDER` | Provider fallback order (`openrouter,gemini`) |
| `OPENROUTER_API_KEYS` | Comma-separated OpenRouter API keys (rotated on 429/401/quota errors) |
| `OPENROUTER_MODELS` | Comma-separated OpenRouter model IDs |
| `GEMINI_API_KEYS` | Comma-separated Gemini API keys (rotated on 429/401/quota errors) |
| `GEMINI_MODELS` | Comma-separated Gemini model IDs |

---

## 📋 Assumptions & Known Limitations

- **Assumptions**:
  1. Bare weekdays resolve to the nearest date on/after clinic today (`Tuesday` = 15 Dec, `Friday` = 18 Dec); `next <weekday>` resolves to the following calendar week (`next Monday` = 21 Dec). Roman Urdu `kal` = tomorrow (16 Dec) and `parson` = day after tomorrow (17 Dec).
  2. Unqualified times `1–7` mean PM (`4` = `16:00`); `morning` (<12:00), `afternoon` (12:00–17:00), and `evening` (>=17:00) offer up to 3 matching free slot buttons rather than guessing.
  3. Rescheduling keeps the same doctor and keeps the previous time if none is specified.
  4. A patient cannot hold two `BOOKED` appointments at the exact same date and time.
  5. Pending confirmation cards expire after 15 minutes; a new proposal supersedes any older pending card.
- **Known Limitations**:
  - Free-tier AI provider rate limits and cold starts can cause occasional latency on the first request; deterministic guards handle emergency, privacy, and yes/no confirmations with zero AI calls.
  - Clinic clock is fixed to `2026-12-15 09:00` by design for deterministic evaluation.
  - In-app notifications update while the app is open (15-second polling); they are not delivered while the user is signed out or the app is closed.

---

## 🚦 Lighthouse Testing

Audited in Chrome DevTools Lighthouse on `http://localhost:3000/` with **100/100** across **Performance**, **Accessibility**, **Best Practices**, and **SEO** (plus **2/2** Agentic Browsing).

## 🗄️ Database migrations

Run `npm run db:migrate` before starting the app. Migrations 005 and 006 add optional chat metadata; migration 007 adds the waitlist offer and in-app notification lifecycle. Existing conversations remain readable.


![Lighthouse Audit Report](docs/lighthouse-report.jpg)
