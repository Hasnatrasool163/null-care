"""Transcribe one bounded 16 kHz mono PCM clip without storing patient audio."""
import sys
import numpy as np
from faster_whisper import WhisperModel

samples = np.frombuffer(sys.stdin.buffer.read(), dtype="<f4")
if not np.isfinite(samples).all() or np.max(np.abs(samples)) > 1.1:
    raise ValueError("Invalid PCM")
if np.max(np.abs(samples)) < 0.004:
    sys.exit(0)
model = WhisperModel("base.en", device="cpu", compute_type="int8",
                     local_files_only=True, cpu_threads=3)
segments, _ = model.transcribe(samples, language="en", beam_size=2,
                              vad_filter=True, condition_on_previous_text=False)
print(" ".join(s.text.strip() for s in segments if s.no_speech_prob < 0.75))
