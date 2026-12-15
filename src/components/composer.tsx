"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUp, Mic, Square, X } from "lucide-react";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { localVoice, browserVoice, type VoiceSession } from "@/lib/dictation";
import { LoaderCircle } from "lucide-react";
import { Button } from "./ui/button";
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
  const over = draft.length - 500;
  return (
    <div className="shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
      {recording && (
        <div className="bg-ink text-background animate-page-in mb-2 rounded-xl px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium">
            <span role="status" className="lineup">
              {stage === "listening" ? (
                <span className="relative grid size-5 place-items-center">
                  <span className="bg-destructive absolute inset-0 rounded-full opacity-40 motion-safe:animate-ping" />
                  <Mic className="relative" size={15} aria-hidden="true" />
                </span>
              ) : (
                <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />
              )}
              {label}
            </span>
            {stage === "listening" && (
              <>
                <div aria-hidden="true" className="ml-auto flex h-6 items-center gap-[3px]">
                  {Array.from({ length: 14 }, (_, i) => (
                    <span
                      key={i}
                      className={
                        "w-[3px] rounded-full transition-[height] duration-100 " +
                        (local
                          ? level > i * 0.72
                            ? "bg-primary"
                            : "bg-background/25"
                          : "bg-primary animate-breathe")
                      }
                      style={{
                        height: local ? 4 + Math.max(0, Math.min(1, level / 10)) * (6 + ((i * 7) % 13)) : 6 + ((i * 5) % 14),
                        animationDelay: i * 70 + "ms",
                      }}
                    />
                  ))}
                </div>
                <span className="time text-background/70 text-xs">
                  0:{String(seconds).padStart(2, "0")} / 0:30
                </span>
              </>
            )}
          </div>
          {words && (
            <p className="text-background/85 mt-2 max-h-16 overflow-auto border-l-2 border-primary pl-2 text-sm italic">
              {words}
            </p>
          )}
          {stage === "listening" && local && (
            <p className="text-background/60 mt-1.5 text-xs">
              Press Stop when finished. Your transcript will appear below for review.
            </p>
          )}
        </div>
      )}
      {notice && (
        <div className="bg-sun-soft text-sun-foreground animate-page-in mb-2 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2.5 text-sm">
          <span role="status" className="min-w-0 flex-1">
            {notice}
          </span>
          {undo?.after === draft ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                edit(undo.before);
                setNotice("");
                setUndo(null);
              }}
            >
              Undo
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={start}>
              Retry
            </Button>
          )}
        </div>
      )}
      <div
        className={
          "bg-card flex items-end gap-1.5 rounded-2xl border p-1.5 transition-[border-color,box-shadow] focus-within:border-primary/60 focus-within:ring-[3px] focus-within:ring-primary/12 " +
          (over > 0 ? "border-destructive/60" : "border-input")
        }
      >
        <textarea
          ref={field}
          id="message"
          rows={1}
          readOnly={recording}
          aria-label="Message assistant"
          aria-describedby="composer-help"
          placeholder={recording ? "Listening…" : "Message the clinic assistant…"}
          value={draft}
          onChange={(e) => {
            edit(e.target.value);
            setNotice("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!recording && !busy && draft.trim() && draft.length <= 500) submit();
            }
          }}
          className="placeholder:text-muted-foreground/80 max-h-36 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-base [field-sizing:content] focus-visible:outline-none! sm:text-[15px]"
        />
        {recording ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Discard recording"
              className="size-11 rounded-xl"
              onClick={discard}
            >
              <X size={18} />
            </Button>
            <Button
              variant="destructive"
              aria-label="Stop recording"
              tooltip={false}
              className="h-11 rounded-xl"
              disabled={stage !== "listening"}
              onClick={() => {
                active.current?.stop();
              }}
            >
              <Square size={13} fill="currentColor" aria-hidden="true" /> Stop
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Dictate message"
              tooltip={canDictate ? "Dictate in English" : "Voice input isn’t available here"}
              disabled={!canDictate || busy || config.isPending}
              className="text-muted-foreground size-11 rounded-xl"
              onClick={start}
            >
              <Mic size={19} />
            </Button>
            <Button
              size="icon"
              aria-label="Send message"
              tooltip={false}
              className="size-11 rounded-xl"
              disabled={busy || !draft.trim() || draft.length > 500}
              onClick={submit}
            >
              <ArrowUp size={20} className="group-hover/btn:-translate-y-0.5" />
            </Button>
          </>
        )}
      </div>
      <div id="composer-help" className="text-muted-foreground mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs">
        <span className="min-w-0">
          {config.isPending
            ? "Checking voice input…"
            : !canDictate
              ? "Voice input isn’t available here. Type in English or Roman Urdu."
              : local
                ? "English dictation · Processed on this clinic server after Stop or 30 seconds."
                : "English dictation may send audio to your browser’s speech service."}
        </span>
        {draft.length >= 400 && (
          <span className={"time shrink-0 " + (over > 0 ? "text-destructive font-medium" : "")}>
            {draft.length}/500{over > 0 ? ` · remove ${over}` : ""}
          </span>
        )}
      </div>
    </div>
  );
}
