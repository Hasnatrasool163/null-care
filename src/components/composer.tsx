"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUp, Mic, Square, X } from "lucide-react";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { localVoice, browserVoice, type VoiceSession } from "@/lib/dictation";
import { LoaderCircle } from "lucide-react";
const subscribe = () => () => {};
function supportsSpeech() {
  return (
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)
  );
}

export function Composer({
  draft,
  edit,
  send,
  busy,
  visible,
}: {
  draft: string;
  edit: (text: string) => void;
  send: () => void;
  busy: boolean;
  visible: boolean;
}) {
  const config = useQuery({
    queryKey: ["speech"],
    queryFn: () => api<{ local: boolean }>("/api/transcribe"),
    staleTime: Infinity,
  });
  const local = !!config.data?.local;
  const active = useRef<VoiceSession | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [stage, setStage] = useState<
    "ready" | "permission" | "listening" | "processing"
  >("ready");
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<{ before: string; after: string } | null>(
    null,
  );
  const [words, setWords] = useState("");
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const browserSupported = useSyncExternalStore(
    subscribe,
    supportsSpeech,
    () => false,
  );
  const canDictate = local
    ? typeof window !== "undefined" &&
      !!navigator.mediaDevices?.getUserMedia &&
      !!window.MediaRecorder &&
      !!window.AudioContext
    : config.isSuccess && browserSupported;
  const recording = stage !== "ready";
  function discard() {
    const session = active.current;
    active.current = null;
    session?.cancel();
    setStage("ready");
    setWords("");
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) discard();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      const session = active.current;
      active.current = null;
      session?.cancel();
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    if (!visible || busy) {
      const timer = setTimeout(discard, 0);
      return () => clearTimeout(timer);
    }
    const clock =
      stage === "listening"
        ? setInterval(() => setSeconds((n) => n + 1), 1000)
        : undefined;
    const timer = setTimeout(
      () => {
        if (stage === "listening") active.current?.stop();
        else {
          discard();
          setNotice("Voice input timed out. Please try again or type.");
        }
      },
      stage === "processing" ? 35000 : 30000,
    );
    return () => {
      clearInterval(clock);
      clearTimeout(timer);
    };
  }, [recording, stage, visible, busy]);
  function start() {
    if (active.current) return;
    setNotice("");
    setUndo(null);
    setSeconds(0);
    setWords("");
    setLevel(0);
    setStage("permission");
    const pos = field.current?.selectionStart ?? draft.length;
    const end = field.current?.selectionEnd ?? pos;
    try {
      const session = (local ? localVoice : browserVoice)({
        listening: () => {
          if (active.current === session) setStage("listening");
        },
        processing: () => {
          if (active.current === session) setStage("processing");
        },
        words: (t) => {
          if (active.current === session) setWords(t);
        },
        level: (n) => {
          if (active.current === session) setLevel(n);
        },
        finish: (text, error) => {
          if (active.current !== session) return;
          active.current = null;
          setStage("ready");
          if (text) {
            const left = draft.slice(0, pos),
              right = draft.slice(end);
            const insert =
              (/\S$/.test(left) ? " " : "") +
              text +
              (/^\S/.test(right) ? " " : "");
            const after = left + insert + right;
            edit(after);
            setUndo({ before: draft, after });
            requestAnimationFrame(() => {
              field.current?.focus();
              field.current?.setSelectionRange(
                pos + insert.length,
                pos + insert.length,
              );
            });
          }
          setNotice(
            error
              ? text
                ? "Partial transcript. " + error
                : error
              : "Review names and times before sending.",
          );
        },
      });
      active.current = session;
    } catch (e) {
      discard();
      setNotice(
        e instanceof Error
          ? e.message
          : "Voice input unavailable. You can still type.",
      );
    }
  }
  function submit() {
    setNotice("");
    setUndo(null);
    send();
    field.current?.focus();
  }
  const label =
    stage === "permission"
      ? "Waiting for microphone access…"
      : stage === "processing"
        ? "Transcribing your message…"
        : "Listening…";
  return (
    <div className="p-3 sm:p-5">
      {recording && (
        <div className="bg-accent text-accent-foreground mb-2 rounded-xl px-3 py-3">
          <div className="lineup text-sm font-medium">
            <span role="status" className="lineup">
              {stage === "listening" ? (
                <Mic className="animate-pulse" size={17} />
              ) : (
                <LoaderCircle className="animate-spin" size={17} />
              )}
              {label}
            </span>
            {stage === "listening" && (
              <>
                <div
                  aria-hidden="true"
                  className="ml-auto flex items-center gap-0.5"
                >
                  {Array.from({ length: 10 }, (_, i) => (
                    <span
                      key={i}
                      className={
                        "w-1 rounded-full " +
                        (local
                          ? level > i
                            ? "bg-primary"
                            : "bg-primary/20"
                          : "bg-primary animate-pulse")
                      }
                      style={{
                        height: 6 + i * 1.5,
                        animationDelay: i * 90 + "ms",
                      }}
                    />
                  ))}
                </div>
                <span className="text-xs tabular-nums">{seconds}s / 30s</span>
              </>
            )}
          </div>
          {words && (
            <p className="mt-1 max-h-16 overflow-auto text-sm wrap-anywhere">
              {words}
            </p>
          )}
          {stage === "listening" && local && (
            <p className="mt-1 text-xs">
              Press Stop when finished. Your transcript will appear below.
            </p>
          )}
        </div>
      )}
      {notice && (
        <div className="hint bg-muted mb-2 flex flex-wrap items-center gap-2 rounded-xl p-3">
          <span role="status" className="flex-1">
            {notice}
          </span>
          {undo?.after === draft ? (
            <button
              className="action"
              onClick={() => {
                edit(undo.before);
                setNotice("");
                setUndo(null);
              }}
            >
              Undo
            </button>
          ) : (
            <button className="action" disabled={busy} onClick={start}>
              Retry
            </button>
          )}
        </div>
      )}
      <div className="lineup border-input bg-card focus-within:border-primary focus-within:ring-primary/10 rounded-2xl border p-2 shadow-sm focus-within:ring-3">
        <textarea
          ref={field}
          id="message"
          rows={1}
          readOnly={recording}
          aria-label="Message assistant"
          placeholder="Type a message…"
          value={draft}
          onChange={(e) => {
            edit(e.target.value);
            setNotice("");
          }}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              if (!recording && !busy && draft.trim() && draft.length <= 500)
                submit();
            }
          }}
          className="[field-sizing:content] max-h-32 min-w-0 flex-1 resize-none px-2 py-2 text-base focus-visible:outline-none!"
        />
        {recording ? (
          <>
            <button
              aria-label="Discard recording"
              className="action size-11"
              onClick={discard}
            >
              <X />
            </button>
            <button
              aria-label="Stop recording"
              className="action danger h-11"
              disabled={stage !== "listening"}
              onClick={() => {
                active.current?.stop();
              }}
            >
              <Square size={14} /> Stop
            </button>
          </>
        ) : (
          <>
            <button
              aria-label="Dictate message"
              title={
                canDictate
                  ? "Dictate in English"
                  : "Voice input unavailable. Type your message."
              }
              disabled={!canDictate || busy || config.isPending}
              className="action text-muted-foreground size-11 border-none"
              onClick={start}
            >
              <Mic size={20} />
            </button>
            <button
              aria-label="Send message"
              className="action solid size-11"
              disabled={busy || !draft.trim() || draft.length > 500}
              onClick={submit}
            >
              <ArrowUp size={21} />
            </button>
          </>
        )}
      </div>
      <div className="text-muted-foreground mt-2 text-center text-xs">
        {draft.length >= 450 && (
          <span className={draft.length > 500 ? "block text-destructive" : "block"}>
            {draft.length} / 500 characters{" "}
            {draft.length > 500 ? " · Remove " + (draft.length - 500) : ""}
          </span>
        )}
        {config.isPending ? (
          "Checking voice input…"
        ) : !canDictate ? (
          "Voice input unavailable here. Type your message or use keyboard dictation."
        ) : local ? (
          "English dictation · Processed on this clinic server after Stop or 30 seconds."
        ) : (
          "English dictation may send audio to your browser’s speech service."
        )}
      </div>
    </div>
  );
}
