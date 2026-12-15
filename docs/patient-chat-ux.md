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
