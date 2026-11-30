/**
 * Engine 2: works in any browser. Record the microphone, send the clip to /api/stt,
 * where Groq's Whisper turns it into text.
 */
import type { ListenOptions, ListenSession, RecognitionError } from "./recognition-types";

/** Where "loud enough to be speech" starts, before adapting to background noise. */
const MIN_SPEECH_LEVEL = 0.02;
const NOISE_MARGIN = 3;
const DEFAULT_SILENCE_MS = 1300;
const NO_SPEECH_MS = 8000;
const MAX_RECORDING_MS = 25000;
const CALIBRATION_MS = 400;
const TICK_MS = 100;

const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

type AudioContextConstructor = typeof AudioContext;

function audioContextConstructor(): AudioContextConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const scope = window as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

export function isRecordingSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined"
  );
}

let sharedContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  const Context = audioContextConstructor();
  if (!Context) return null;
  sharedContext ??= new Context();
  return sharedContext;
}

/** Call from a tap or click. Browsers only let audio start after one. */
export function primeRecording(): void {
  void getContext()?.resume().catch(() => {});
}

export function listenWithGroq(options: ListenOptions): ListenSession | null {
  if (!isRecordingSupported()) {
    options.onError("unsupported");
    options.onEnd();
    return null;
  }

  const silenceMs = options.silenceMs ?? DEFAULT_SILENCE_MS;
  const abort = new AbortController();
  let cancelled = false;
  let finished = false;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  const chunks: Blob[] = [];

  let speechDetected = false;
  /** If audio levels cannot be read, the applicant ends the answer with the Stop button. */
  let levelsAvailable = false;

  function releaseMicrophone() {
    clearInterval(timer);
    source?.disconnect();
    stream?.getTracks().forEach((track) => track.stop());
    source = stream = null;
  }

  function fail(error: RecognitionError) {
    options.onError(error);
    options.onEnd();
  }

  async function upload(blob: Blob) {
    try {
      const response = await fetch(`/api/stt?lang=${options.lang}`, {
        method: "POST",
        headers: { "content-type": blob.type || "audio/webm" },
        body: blob,
        signal: abort.signal,
      });
      if (response.status === 503) return fail("service-not-allowed");
      if (!response.ok) return fail("network");
      const { transcript, language } = (await response.json()) as { transcript?: string; language?: string };
      if (cancelled) return;
      if (!transcript) return fail("no-speech");
      options.onDetectedLanguage?.(language);
      options.onTranscript(transcript, true);
      options.onEnd();
    } catch {
      if (!cancelled) fail("network");
    }
  }

  function finish() {
    if (finished) return;
    finished = true;
    clearInterval(timer);
    if (cancelled) return releaseMicrophone();
    if (!recorder || recorder.state === "inactive") {
      releaseMicrophone();
      return fail("no-speech");
    }
    recorder.onstop = () => {
      releaseMicrophone();
      if (cancelled) return;
      if (levelsAvailable && !speechDetected) return fail("no-speech");
      void upload(new Blob(chunks, { type: recorder?.mimeType || "audio/webm" }));
    };
    recorder.stop();
  }

  async function begin() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
    } catch (error) {
      if (cancelled) return;
      const name = error instanceof DOMException ? error.name : "";
      return fail(
        name === "NotAllowedError" || name === "SecurityError"
          ? "not-allowed"
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "audio-capture"
            : "unknown",
      );
    }
    if (finished) {
      // Stopped or cancelled while waiting for the microphone permission.
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
      return;
    }

    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch {
      releaseMicrophone();
      return fail("unknown");
    }
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    // Watch the loudness so the answer ends by itself after a pause.
    const context = getContext();
    await context?.resume().catch(() => {});
    let analyser: AnalyserNode | null = null;
    if (context && context.state === "running") {
      source = context.createMediaStreamSource(stream);
      analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      levelsAvailable = true;
    }

    const samples = new Float32Array(analyser?.fftSize ?? 0);
    const startedAt = performance.now();
    let noiseFloor = 0;
    let lastLoudAt = 0;

    timer = setInterval(() => {
      const now = performance.now();
      const elapsed = now - startedAt;
      if (elapsed > MAX_RECORDING_MS) return finish();
      if (!analyser) return;

      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const level = Math.sqrt(sum / samples.length);

      // The first moments are background noise; later sound must stand out from it.
      if (elapsed < CALIBRATION_MS) {
        noiseFloor = Math.max(noiseFloor, level);
        return;
      }
      if (level > Math.max(MIN_SPEECH_LEVEL, noiseFloor * NOISE_MARGIN)) {
        speechDetected = true;
        lastLoudAt = now;
      }
      if (speechDetected && now - lastLoudAt > silenceMs) finish();
      else if (!speechDetected && elapsed > NO_SPEECH_MS) finish();
    }, TICK_MS);

    recorder.start();
    options.onStart();
  }

  void begin();

  return {
    stop: () => finish(),
    cancel: () => {
      cancelled = true;
      abort.abort();
      finish();
    },
  };
}
