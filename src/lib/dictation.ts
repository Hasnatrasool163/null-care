type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: () => void;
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
export type VoiceSession = { stop: () => void; cancel: () => void };
type Callbacks = {
  listening: () => void;
  processing: () => void;
  words: (text: string) => void;
  level: (n: number) => void;
  finish: (text: string, error?: string) => void;
};
const errors: Record<string, string> = {
  network:
    "The browser’s speech service couldn’t connect. Check your connection or use keyboard dictation.",
  "audio-capture":
    "No microphone input. Check the selected microphone and close other recording apps.",
  "not-allowed":
    "Microphone access is blocked. Allow it in site settings and your system’s privacy settings.",
  "service-not-allowed":
    "This browser blocks speech recognition. Try another browser or keyboard dictation.",
  "no-speech":
    "No speech detected. Check your input volume and speak after Listening appears.",
  "language-not-supported":
    "English recognition isn’t available in this browser.",
  aborted: "Dictation was interrupted. Your draft is safe.",
};
export function browserVoice(cb: Callbacks): VoiceSession {
  const w = window as SpeechWindow;
  const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Speech)
    throw new Error(
      "This browser doesn’t support dictation. Use your keyboard microphone or type.",
    );
  const rec = new Speech();
  let text = "";
  rec.lang = "en-US";
  rec.interimResults = true;
  rec.continuous = false;
  rec.onstart = cb.listening;
  rec.onresult = (e) => {
    text = Array.from(e.results, (r) => r[0]?.transcript)
      .join(" ")
      .trim();
    cb.words(text);
  };
  rec.onerror = (e) =>
    cb.finish(
      text,
      errors[e.error] ?? "Speech recognition failed. Try again or type.",
    );
  rec.onend = () => cb.finish(text, text ? undefined : errors["no-speech"]);
  rec.start();
  return {
    cancel: () => rec.abort(),
    stop: () => {
      cb.processing();
      rec.stop();
    },
  };
}

export function localVoice(cb: Callbacks): VoiceSession {
  if (
    !navigator.mediaDevices?.getUserMedia ||
    !window.MediaRecorder ||
    !window.AudioContext
  )
    throw new Error(
      "Voice recording needs a secure page and a supported browser.",
    );
  const controller = new AbortController();
  const { signal } = controller;
  const context = new AudioContext();
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let frame = 0;
  const chunks: Blob[] = [];
  function release() {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((t) => t.stop());
    if (context.state !== "closed") void context.close();
  }
  async function transcribe() {
    release();
    if (signal.aborted) return;
    cb.processing();
    try {
      const data = await new Blob(chunks).arrayBuffer();
      chunks.length = 0;
      const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(
        data,
      );
      if (signal.aborted) return;
      const samples = audio.getChannelData(0);
      if (samples.length < 4800) {
        cb.finish("", "Recording was too short. Speak before pressing Stop.");
        return;
      }
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: new Float32Array(samples),
        signal,
      });
      const result = await res.json();
      if (!res.ok || !result.ok) {
        cb.finish("", result.error?.message ?? "Transcription is unavailable.");
        return;
      }
      cb.finish(
        result.data.text,
        result.data.text ? undefined : errors["no-speech"],
      );
    } catch {
      if (!signal.aborted)
        cb.finish(
          "",
          "Couldn’t transcribe the recording. Retry or use keyboard dictation.",
        );
    }
  }
  void navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((mic) => {
      if (signal.aborted) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(mic).connect(analyser);
      const samples = new Uint8Array(256);
      function measure() {
        analyser.getByteTimeDomainData(samples);
        const peak = samples.reduce(
          (n, v) => Math.max(n, Math.abs(v - 128)),
          0,
        );
        cb.level(Math.min(10, Math.round(peak / 4)));
        frame = requestAnimationFrame(measure);
      }
      recorder = new MediaRecorder(mic);
      recorder.ondataavailable = (e) => {
        if (e.data.size && !signal.aborted) chunks.push(e.data);
      };
      recorder.onstop = () => void transcribe();
      recorder.onerror = () => {
        controller.abort();
        release();
        cb.finish("", errors["audio-capture"]);
      };
      recorder.start();
      measure();
      cb.listening();
    })
    .catch((e) => {
      release();
      if (!signal.aborted)
        cb.finish(
          "",
          errors[
            e.name === "NotAllowedError" ? "not-allowed" : "audio-capture"
          ],
        );
    });
  return {
    stop: () => {
      if (recorder?.state === "recording") recorder.stop();
    },
    cancel: () => {
      controller.abort();
      if (recorder?.state === "recording") recorder.stop();
      release();
      chunks.length = 0;
    },
  };
}
