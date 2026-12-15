# Patient chat interaction guide

Show the signed-in patient's name and clinic date in the header. Keep the saved appointment visible beside chat on desktop and one tap away on mobile. Use English for the initial voice experience. Keep typing available even if speech recognition is unavailable.

## Voice input

Use a labelled microphone beside Send. Ask for access only after a tap. Explain where audio is processed before recording, based on the actual transcription provider. If the service is unavailable or its processing is unknown, leave dictation off. Never record on login.

| State | What the patient sees | Controls and outcome |
| --- | --- | --- |
| Ready | Microphone labelled “Dictate message” | Tap to start. Preserve the existing draft and insertion point. |
| Permission requested | “Allow microphone access to dictate a message.” | Cancel returns to typing. Ignore late permission results after cancellation. |
| Listening | “Listening…”, elapsed time and live words where available | Stop or Discard. Show provisional words separately from the existing draft. Disable Send during capture. |
| Transcribing | “Turning your speech into text…” | Release the microphone. Discard remains available. |
| Ready to review | “Check the names, dates and times before sending.” | Insert final text once. Allow editing, undo dictation or Send. Never submit audio or text automatically to chat. |
| Silence or unclear audio | “I couldn’t hear that clearly.” | Try again or type. Preserve the draft. |
| Permission denied | “Microphone access is off. You can still type.” | Explain how to enable access on request. Avoid repeated prompts. |
| Unsupported, missing or busy microphone | “Voice input isn’t available right now.” | Keep the composer usable. Offer retry for temporary failures. |
| Transcription failed | “I couldn’t finish transcribing. Try again or type.” | Preserve original text. Offer any usable partial text for review. |
| Over 500 characters | Show count and number of characters to remove | Keep all text editable. Disable Send until within limit. |

Stop capture on navigation, tab hiding, sign-out or session expiry. Discard late results. Never carry drafts or transcripts across accounts. Do not retain raw audio in the frontend. A dictated “yes” remains a draft until the patient sends it. Interpret it only against the same active proposal, never a replacement.

## From message to saved appointment

Use a single inline status bubble. Update it from real events. Skip steps that do not apply. Never simulate work with timed messages. If the assistant returns a complete answer at once, display it immediately.

| State | Patient-facing example | Visible behaviour |
| --- | --- | --- |
| Sending | “Sending your message…” | Show the outgoing message once. Prevent duplicate sends. |
| Received | “Reading your request…” | Allow drafting the next message. |
| Looking up a visit | “Looking up your appointments…” | Keep saved appointments visible. |
| Clarifying | “Which visit would you like to move?” | Show selectable appointments with doctor and full date. |
| Checking a slot | “Checking whether Dr. Nadia is free on Friday 18 December 2026 at 11:00…” | Show the interpreted date and time before asking for approval. |
| Finding alternatives | “Looking for nearby times…” | Replace progress with available options. Selecting one opens a proposal. |
| Writing | “Writing a reply…” | Use only when signalled. Replace with visible streamed text as soon as it starts. |
| Slow response | “This is taking longer than usual.” | Keep the current task visible. On timeout offer retry for a read-only request. |
| Awaiting approval | “Your Thursday appointment is still booked.” | Compare Current and Proposed with full dates, doctor and time. Show expiry. Offer Confirm change and Keep current appointment. |
| Saving | “Saving your change…” | Disable both actions. Keep the saved time visible until success. |
| Saved | “Your appointment moved to Friday 18 December 2026 at 11:00.” | Lock the card. Update the appointment panel and mark the mobile tab Updated until viewed. |
| Declined | “Nothing changed. Your Thursday appointment is still booked.” | Lock the card and retain the saved visit. |
| Conflict | “That time was just booked. Your original appointment is still booked.” | Show available alternatives without identifying another patient. |
| Expired or replaced | “This offer expired” or “Replaced by a newer request” | Disable old actions. Offer a fresh availability check for an expired proposal. |
| Save outcome unknown | “We lost connection while saving. Checking your appointment…” | Verify before retrying. If still unknown, label prior details Last known and offer Check again. Never automatically repeat a save. |
| Saved but list refresh failed | “Your change was saved. We couldn’t refresh your list.” | Keep the confirmed receipt visible. Retry only the list refresh. |
| Assistant unavailable | “I couldn’t reply. Please try again.” | Keep the failed message and saved visits accessible. Check pending action status before resending any confirmation. |

Use action-specific labels for booking and cancellation. For cancellation use Keep appointment and Yes, cancel appointment. A new booking proposal says “Not booked yet.” A cancellation proposal says “Your appointment is still booked.” Never suggest that an offered time is reserved.

## Interruptions and accessibility

- An emergency response immediately replaces routine progress with the challenge pack's emergency message and Call 1122 action. Hide booking prompts and prevent stale actions from taking focus.
- On refresh, restore saved conversation and proposal status. Never restart recording. On reset or account change, clear stale cards and drafts.
- Use a polite live region for stage changes, not each elapsed second, token or interim transcript. Keep keyboard focus in the composer unless the patient opens another control.
- Give Stop, Discard and Send separate labels and touch targets. Avoid relying on motion or colour. At 360px keep the recording controls above the keyboard.
- When the patient scrolls up, preserve their reading position and show a New message shortcut. Keep results in chat even after temporary notifications disappear.

## Running English dictation

Use localhost or HTTPS. When the clinic server has no speech runtime configured, supported browsers use their own speech service. The composer identifies the service before recording. Typed chat supports English and Roman Urdu.

For clinic-hosted speech, run these commands from the project root under the same account that runs Next.js.

```sh
uv venv .venv-voice
uv pip install --python .venv-voice/bin/python faster-whisper==1.2.1
.venv-voice/bin/python -c 'from faster_whisper import WhisperModel; WhisperModel("base.en", device="cpu", compute_type="int8")'
```

Set `CLINIC_SPEECH_PYTHON=.venv-voice/bin/python` in the ignored `.env.local` and restart the app. The Node server needs access to the Python interpreter, the cached model and `scripts/transcribe.py`. The patient’s browser records up to 30 seconds. Stop or the time limit sends the clip to the signed-in patient endpoint. Discard during recording releases the mic without uploading. The server transcribes in memory. Review and edit the resulting draft before pressing Send.

## Regression checklist

Use a disposable seeded clinic for the booking tests. The verification scripts change appointments and reset demo records. Live AI checks use provider quota.

| Area | Check |
| --- | --- |
| English and Roman Urdu | Run `npm run verify:ai` against the test server. Check date and time interpretation, ambiguous requests, alternatives, no-op changes, confirmation, refusal, privacy and emergency responses. |
| Chat feedback | Watch for pinned progress during a lookup and availability check. Expand Assistant activity after a reply. Reload to verify that messages and proposal states survive. Transient progress should clear. |
| Appointment consistency | Run `npm run verify` and the browser suite in the README. Check the patient receipt, reception list and doctor schedule after a change. |
| English voice | With Playwright and Chromium installed, run `PORT=3100 node tests/voice-browser.mjs /path/to/fixture.wav` against the local speech server. Use a two-second English WAV saying “Move my appointment to Friday at eleven.” The test checks review, undo, discard and simulated permission denial at 360px. |
| Physical devices | Manually check a quiet mic, background noise, Bluetooth input, OS permissions, switching tabs, the 30-second cutoff and a phone keyboard. Verify the input meter responds to speech. |
| Accessibility and recovery | Check focus and announcements with a screen reader. Interrupt the connection during saving, verify the saved result after reconnecting and check that a second save never occurs. |
