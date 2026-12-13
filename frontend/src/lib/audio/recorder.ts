/**
 * Records the microphone until the person stops talking, then hands back the clip.
 * The clip goes to the backend, where Sarvam turns it into text.
 */

export type RecordError = "no-speech" | "not-allowed" | "audio-capture" | "unsupported" | "unknown";

export type RecordResult = { ok: true; blob: Blob } | { ok: false; error: RecordError };

export interface Recording {
  /** Resolves when recording ends: by silence, by stop(), or by an error. Never rejects. */
  done: Promise<RecordResult>;
  /** Stop and keep what was recorded. */
  stop(): void;
  /** Stop and throw it away. `done` then resolves with an error and nothing is sent. */
  cancel(): void;
  /** For bargeIn: the question has finished playing, so silence now counts as no answer. */
  promptEnded(): void;
}

export interface RecordOptions {
  /** Silence after speech that ends the clip. */
  silenceMs?: number;
  onStart?(): void;
  /** A question is playing while we record, and the applicant may answer over it. */
  bargeIn?: boolean;
  /** For bargeIn: the applicant started talking, so the question should stop. */
  onSpeech?(): void;
}

/** Where "loud enough to be speech" starts, before adapting to background noise. */
const MIN_SPEECH_LEVEL = 0.02;
const NOISE_MARGIN = 3;
const DEFAULT_SILENCE_MS = 1400;
const NO_SPEECH_MS = 9000;
const MAX_RECORDING_MS = 28000; // the speech service takes up to 30 seconds
const CALIBRATION_MS = 400;
const TICK_MS = 100;
/**
 * Talking over a question must be louder and last longer than usual, because some of the
 * question can leak from the speaker into the microphone even with echo cancellation.
 */
const BARGE_LEVEL = 0.04;
const BARGE_LOUD_TICKS = 2; // of the last three
const BARGE_MAX_NOISE = 0.02;
/** While nobody has spoken over the question, the clip starts afresh this often, so it stays short. */
const SEGMENT_MS = 3000;

const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

type AudioContextConstructor = typeof AudioContext;

function audioContextConstructor(): AudioContextConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const scope = window as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

export function isRecordingSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function" && typeof MediaRecorder !== "undefined";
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

export function startRecording({ silenceMs = DEFAULT_SILENCE_MS, onStart, bargeIn = false, onSpeech }: RecordOptions = {}): Recording {
  let resolve!: (result: RecordResult) => void;
  const done = new Promise<RecordResult>((r) => (resolve = r));

  if (!isRecordingSupported()) {
    resolve({ ok: false, error: "unsupported" });
    return { done, stop: () => {}, cancel: () => {}, promptEnded: () => {} };
  }

  let cancelled = false;
  let finished = false;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let chunks: Blob[] = [];
  let options: MediaRecorderOptions | undefined;
  /** The question is still playing and nobody has talked over it. */
  let prompting = bargeIn;
  /** When the current clip began, and since when we have been waiting for the applicant. */
  let segmentAt = 0;
  let waitingSince = 0;

  /** Starts a new clip and drops the one before. Only used while nobody is speaking. */
  function record() {
    const next = new MediaRecorder(stream!, options);
    const parts: Blob[] = [];
    next.ondataavailable = (event) => {
      if (event.data.size > 0) parts.push(event.data);
    };
    next.start();
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.stop();
    }
    recorder = next;
    chunks = parts;
    segmentAt = performance.now();
  }

  let speechDetected = false;
  /** If audio levels cannot be read, the applicant ends the answer with the stop button. */
  let levelsAvailable = false;

  function release() {
    clearInterval(timer);
    source?.disconnect();
    stream?.getTracks().forEach((track) => track.stop());
    source = stream = null;
  }

  function fail(error: RecordError) {
    finished = true;
    release();
    resolve({ ok: false, error });
  }

  function finish() {
    if (finished) return;
    finished = true;
    clearInterval(timer);
    if (cancelled) {
      release();
      return resolve({ ok: false, error: "unknown" });
    }
    if (!recorder || recorder.state === "inactive") {
      release();
      return resolve({ ok: false, error: "no-speech" });
    }
    recorder.onstop = () => {
      release();
      if (cancelled) return resolve({ ok: false, error: "unknown" });
      if (levelsAvailable && !speechDetected) return resolve({ ok: false, error: "no-speech" });
      resolve({ ok: true, blob: new Blob(chunks, { type: recorder?.mimeType || "audio/webm" }) });
    };
    recorder.stop();
  }

  async function begin() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (error) {
      if (finished) return;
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
      return resolve({ ok: false, error: "unknown" });
    }

    const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    options = mimeType ? { mimeType } : undefined;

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
    waitingSince = startedAt;
    let noiseFloor = 0;
    let lastLoudAt = 0;
    let recent: boolean[] = [];

    try {
      record();
    } catch {
      return fail("unknown");
    }

    timer = setInterval(() => {
      const now = performance.now();
      const elapsed = now - startedAt;
      if (!prompting && now - segmentAt > MAX_RECORDING_MS) return finish();
      if (!analyser) return;

      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const level = Math.sqrt(sum / samples.length);

      // The first moments are background noise; later sound must stand out from it.
      if (elapsed < CALIBRATION_MS) {
        noiseFloor = Math.max(noiseFloor, level);
        if (bargeIn) noiseFloor = Math.min(noiseFloor, BARGE_MAX_NOISE);
        return;
      }
      const loud = level > Math.max(prompting ? BARGE_LEVEL : MIN_SPEECH_LEVEL, noiseFloor * NOISE_MARGIN);
      recent = [...recent.slice(-2), loud];
      if (prompting) {
        if (recent.filter(Boolean).length >= BARGE_LOUD_TICKS) {
          prompting = false;
          speechDetected = true;
          lastLoudAt = now;
          onSpeech?.();
        } else if (!loud && now - segmentAt > SEGMENT_MS) {
          record();
        }
        return;
      }
      if (loud) {
        speechDetected = true;
        lastLoudAt = now;
      }
      if (speechDetected && now - lastLoudAt > silenceMs) finish();
      else if (!speechDetected && now - waitingSince > NO_SPEECH_MS) finish();
    }, TICK_MS);

    onStart?.();
  }

  void begin();

  return {
    done,
    stop: () => finish(),
    promptEnded: () => {
      if (!prompting) return;
      prompting = false;
      if (!recorder || finished) return;
      waitingSince = performance.now();
      // Leave the question itself out of the clip.
      record();
    },
    cancel: () => {
      cancelled = true;
      finish();
    },
  };
}
