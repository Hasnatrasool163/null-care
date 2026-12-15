import { execFile } from "node:child_process";
import { authedRoute, Errors, ApiError } from "@/server/http";

export const runtime = "nodejs";
const maxBytes = 16000 * 4 * 31;
export const POST = authedRoute(
  { rateLimit: { max: 12, windowMs: 60000 } },
  async ({ req }) => {
    const python = process.env.CLINIC_SPEECH_PYTHON;
    if (!python)
      throw new ApiError(
        503,
        "UNAVAILABLE",
        "Local transcription is unavailable.",
      );
    const size = Number(req.headers.get("content-length"));
    if (
      req.headers.get("content-type") !== "application/octet-stream" ||
      !Number.isInteger(size) ||
      size <= 0 ||
      size > maxBytes ||
      size % 4
    )
      throw Errors.badRequest("Invalid audio clip.");
    const clip = Buffer.from(await req.arrayBuffer());
    if (clip.length !== size) throw Errors.badRequest("Incomplete recording.");
    const text = await new Promise<string>((resolve, reject) => {
      const proc = execFile(
        python,
        ["scripts/transcribe.py"],
        {
          timeout: 30000,
          signal: req.signal,
          maxBuffer: 8192,
          env: {
            NODE_ENV: process.env.NODE_ENV,
            HOME: process.env.HOME,
            PATH: process.env.PATH,
            HF_HUB_OFFLINE: "1",
          },
        },
        (error, out) => {
          if (error)
            reject(
              new ApiError(
                503,
                "TRANSCRIPTION_FAILED",
                "Speech recognition is unavailable. Try typing or using keyboard dictation.",
              ),
            );
          else resolve(out.trim());
        },
      );
      proc.stdin?.on("error", () => proc.kill());
      proc.stdin?.end(clip);
    });
    return { text };
  },
  ["PATIENT"],
);
export const GET = authedRoute(
  {},
  async () => ({ local: !!process.env.CLINIC_SPEECH_PYTHON }),
  ["PATIENT"],
);
