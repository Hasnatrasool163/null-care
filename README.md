# ShifaCare Clinic - AI Booking Assistant

Next.js + PostgreSQL clinic booking assistant (work in progress).

- Contract: src/shared/schemas/clinic.ts
- Internal interfaces and ownership: docs/clinic-interfaces.md
- Setup: copy .env.example to .env.local, then npm install, npm run db:migrate, npm run dev


## Frontend preview

With dependencies installed, run `NEXT_PUBLIC_USE_MOCKS=true npm run dev` and open [the login screen](http://localhost:3000/login). Select a demo account to fill the form and press Sign in. The role header identifies preview mode.

- Choose Bilal and select Reschedule. Send the suggested message and compare the two dates before confirming.
- Choose Hira and select Book a visit. Send the suggested dentist request to try alternative times.
- Choose Reception to inspect a row, switch to Day schedule, or reset the sample data.
- Choose a doctor to see that doctor's sample schedule.

The preview uses scripted responses and in-memory fixtures. Refreshing or switching accounts reloads the sample data. Use fictional information only. English dictation depends on browser support and microphone permission. Audio may be processed by the browser’s speech provider. The transcript stays editable until sent.

For real sessions, leave the mock flag unset and use the authenticated routes with the clinic services running. Production builds disable the preview. See the [patient interaction guide](docs/patient-chat-ux.md) for target behaviour and edge cases.
