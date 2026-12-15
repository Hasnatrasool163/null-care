import { authedRoute, checkRateLimit } from "@/server/http";
import { handleChatMessage } from "@/server/clinic/ai/chat.service";
import { chatRequestSchema } from "@/shared/schemas/clinic";
import type { ChatStreamEvent } from "@/shared/schemas/clinic";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const HEADERS = {
  "Content-Type": "application/x-ndjson; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  "X-Accel-Buffering": "no",
};

function ndjson(events: ChatStreamEvent[]): Response {
  return new Response(events.map((e) => JSON.stringify(e) + "\n").join(""), {
    headers: HEADERS,
  });
}

/**
 * POST /api/chat  { message }  ->  NDJSON stream of ChatStreamEvent lines.
 * PATIENT only. 401/403 are plain JSON errors from the starter; rate limit and bad input
 * are streamed as `error` events (HTTP 200) so the chat UI handles one format.
 */
export const POST = authedRoute(
  {},
  async ({ req, user }) => {
    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      raw = null;
    }
    const parsed = chatRequestSchema.safeParse(raw);
    if (!parsed.success) {
      const tooLong =
        typeof (raw as { message?: unknown })?.message === "string" &&
        (raw as { message: string }).message.length > 500;
      return ndjson([
        {
          type: "error",
          code: "BAD_REQUEST",
          text: tooLong
            ? "Messages can be at most 500 characters. Please shorten it."
            : "Please type a message (up to 500 characters).",
        },
      ]);
    }
    try {
      await checkRateLimit(`chat:${user.id}`, 20, 60_000);
    } catch {
      return ndjson([
        {
          type: "error",
          code: "RATE_LIMITED",
          text: "You are sending messages too quickly. Please wait a moment and try again.",
        },
      ]);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let open = true;
        const emit = (e: ChatStreamEvent) => {
          if (!open) return;
          try {
            controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
          } catch {
            open = false; // client went away; keep processing so data stays consistent
          }
        };
        try {
          await handleChatMessage(user, parsed.data.message, emit);
        } catch (e) {
          console.error("[api/chat] failed:", e instanceof Error ? e.message : e);
          emit({
            type: "error",
            code: "AI_UNAVAILABLE",
            text: "Something went wrong. Your appointments have not been changed. Please try again.",
          });
        } finally {
          if (open) {
            try {
              controller.close();
            } catch {
              /* already closed */
            }
          }
        }
      },
    });
    return new Response(stream, { headers: HEADERS });
  },
  ["PATIENT"],
);
