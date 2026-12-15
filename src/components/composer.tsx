"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUp, Mic, Square, X } from "lucide-react";

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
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
  const active = useRef<Recognition | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [stage, setStage] = useState<
    "ready" | "permission" | "listening" | "processing"
  >("ready");
  const [notice, setNotice] = useState("");
  const [words, setWords] = useState("");
  const [seconds, setSeconds] = useState(0);
  const canDictate = useSyncExternalStore(
    subscribe,
    supportsSpeech,
    () => false,
  );
  const recording = stage !== "ready";
  function discard() {
    const rec = active.current;
    active.current = null;
    rec?.abort();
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
      const rec = active.current;
      active.current = null;
      rec?.abort();
    };
  }, []);
  useEffect(() => {
    if (stage === "ready") return;
    if (!visible) {
      const timer = setTimeout(discard, 0);
      return () => clearTimeout(timer);
    }
    const timer =
      stage === "listening"
        ? setInterval(() => setSeconds((n) => n + 1), 1000)
        : setTimeout(
            () => {
              discard();
              setNotice("Voice input timed out. Try again or type.");
            },
            stage === "processing" ? 10000 : 30000,
          );
    return () => clearInterval(timer);
  }, [stage, visible]);
  function start() {
    const w = window as SpeechWindow;
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Speech) {
      setNotice(
        "Voice input isn’t available in this browser. You can still type.",
      );
      return;
    }
    let rec: Recognition;
    try {
      rec = new Speech();
    } catch {
      setNotice("Voice input unavailable. You can still type.");
      return;
    }
    active.current = rec;
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    setSeconds(0);
    setNotice("");
    setWords("");
    setStage("permission");
    let text = "";
    Object.assign(rec, {
      onstart: () => {
        if (active.current === rec) setStage("listening");
      },
    });
    rec.onresult = (e) => {
      if (active.current !== rec) return;
      text = Array.from(e.results, (r) => r[0]?.transcript)
        .join(" ")
        .trim();
      setWords(text);
    };
    rec.onerror = (e) => {
      if (active.current !== rec) return;
      discard();
      setNotice(
        e.error === "not-allowed"
          ? "Microphone access is off. Allow it in browser settings or type."
          : "Couldn’t hear that clearly. Try again or type.",
      );
    };
    rec.onend = () => {
      if (active.current !== rec) return;
      active.current = null;
      setStage("ready");
      if (text) {
        edit([draft, text].filter(Boolean).join(" "));
        field.current?.focus();
      }
      setNotice(
        text
          ? "Check names and times before sending."
          : "No speech detected. Try again or type.",
      );
    };
    try {
      rec.start();
    } catch {
      discard();
      setNotice("Microphone unavailable. You can still type.");
    }
  }
  return (
    <div className="p-3 sm:p-5">
      <div role="status" className="hint mb-2 wrap-anywhere">
        {recording ? (
          <>
            {stage === "permission"
              ? "Allow microphone access to dictate"
              : stage === "processing"
                ? "Transcribing…"
                : "Listening… " + seconds + "s"}{" "}
            {words}
          </>
        ) : (
          notice
        )}
      </div>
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
                send();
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
              className="action danger size-11"
              disabled={stage !== "listening"}
              onClick={() => {
                setStage("processing");
                active.current?.stop();
              }}
            >
              <Square size={16} />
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
              disabled={!canDictate || busy}
              className="action text-muted-foreground size-11 border-none"
              onClick={start}
            >
              <Mic size={20} />
            </button>
            <button
              aria-label="Send message"
              className="action solid size-11"
              disabled={busy || !draft.trim() || draft.length > 500}
              onClick={() => {
                send();
                setNotice("");
                field.current?.focus();
              }}
            >
              <ArrowUp size={21} />
            </button>
          </>
        )}
      </div>
      <div className="text-muted-foreground mt-2 text-center text-xs">
        {!canDictate ? (
          "Voice input unavailable here. Type your message or use keyboard dictation."
        ) : draft.length >= 450 ? (
          <span className={draft.length > 500 ? "text-destructive" : ""}>
            {draft.length} / 500 characters
          </span>
        ) : (
          "English dictation may send audio to your browser’s speech service."
        )}
      </div>
    </div>
  );
}
