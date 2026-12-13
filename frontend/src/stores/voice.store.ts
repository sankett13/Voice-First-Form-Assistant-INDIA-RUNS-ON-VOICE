/**
 * The voice side of one turn: the assistant talking, then the microphone listening.
 * It holds only what the screens show (status, what was heard, any error); the
 * conversation itself lives in the session store.
 */
import { create } from "zustand";
import type { SpeechItem } from "@/lib/api/types";
import { isRecordingSupported, primeRecording, startRecording, type Recording, type RecordError, type RecordResult } from "@/lib/audio/recorder";
import { playSpeech, primePlayback, stopPlayback } from "@/lib/audio/player";

export type VoiceStatus = "idle" | "speaking" | "starting" | "listening" | "thinking";
export type VoiceError = RecordError | "network";

interface VoiceState {
  status: VoiceStatus;
  /** The speech being heard right now, so a screen can show it in the same language. */
  saying: SpeechItem | null;
  /** What the applicant said, as the speech service heard it. */
  transcript: string;
  error: VoiceError | null;
  /** Null until the browser has been asked. */
  supported: boolean | null;

  /** Call from a tap or click, so the browser allows the microphone and audio later. */
  prime(): void;
  /** Speech is on its way, so the mic does not show as idle while it is fetched. */
  expectSpeech(): void;
  /** Plays the items, then resolves. */
  speak(items: SpeechItem[]): Promise<void>;
  /**
   * Asks and listens at once: the applicant can answer over the question, which then stops.
   * Resolves like listen().
   */
  converse(items: SpeechItem[], options?: { silenceMs?: number }): Promise<Blob | null>;
  /** Records one answer. Resolves with the clip, or null if nothing usable was recorded. */
  listen(options?: { silenceMs?: number }): Promise<Blob | null>;
  /** Stop everything and discard it. */
  stop(): void;
  /** End the recording now and keep it (the stop button). */
  finish(): void;
  setThinking(thinking: boolean): void;
  setTranscript(text: string): void;
  setError(error: VoiceError | null): void;
  checkSupport(): void;
}

let recording: Recording | null = null;
/** Bumped on every new turn, so late results from an old one are ignored. */
let turn = 0;

export const useVoiceStore = create<VoiceState>()((set, get) => {
  function halt() {
    turn += 1;
    recording?.cancel();
    recording = null;
    stopPlayback();
  }

  const show = (saying: SpeechItem | null) => set({ saying });

  /** What a finished recording means for the screen. */
  function settle(mine: number, result: RecordResult): Blob | null {
    if (mine !== turn) return null; // a newer turn took over
    recording = null;
    if (!result.ok) {
      set({ status: "idle", error: result.error });
      return null;
    }
    set({ status: "thinking" });
    return result.blob;
  }

  return {
    status: "idle",
    saying: null,
    transcript: "",
    error: null,
    supported: null,

    prime: () => {
      primeRecording();
      primePlayback();
    },

    checkSupport: () => set({ supported: isRecordingSupported() }),

    expectSpeech: () => {
      halt();
      set({ status: "speaking", error: null, transcript: "" });
    },

    speak: async (items) => {
      halt();
      const mine = turn;
      set({ error: null });
      if (!items.some((item) => item.audio)) return set({ status: "idle" });
      set({ status: "speaking" });
      await playSpeech(items, show);
      if (mine === turn) set({ status: "idle" });
    },

    listen: async (options) => {
      halt();
      const mine = turn;
      set({ status: "starting", error: null, transcript: "" });
      recording = startRecording({ silenceMs: options?.silenceMs, onStart: () => mine === turn && set({ status: "listening" }) });
      return settle(mine, await recording.done);
    },

    converse: async (items, options) => {
      if (!items.some((item) => item.audio)) return get().listen(options);
      halt();
      const mine = turn;
      set({ status: "speaking", error: null });
      let micOn = false;
      let asked = false;
      let interrupted = false;
      const current = startRecording({
        silenceMs: options?.silenceMs,
        bargeIn: true,
        onStart: () => {
          micOn = true;
          if (mine === turn && asked) set({ status: "listening" });
        },
        onSpeech: () => {
          if (mine !== turn) return;
          interrupted = true;
          stopPlayback();
          set({ status: "listening", transcript: "" });
        },
      });
      recording = current;
      const played = playSpeech(items, show).then(() => {
        if (mine !== turn || interrupted) return;
        asked = true;
        current.promptEnded();
        set({ status: micOn ? "listening" : "starting", transcript: "" });
      });
      const result = await current.done;
      // Without a microphone the question is still asked to the end.
      if (!result.ok && !asked && !interrupted && mine === turn && result.error !== "no-speech") await played;
      if (mine === turn) stopPlayback();
      return settle(mine, result);
    },

    stop: () => {
      halt();
      set({ status: "idle" });
    },

    finish: () => recording?.stop(),

    setThinking: (thinking) => {
      const { status } = get();
      if (thinking) set({ status: "thinking" });
      else if (status === "thinking") set({ status: "idle" });
    },

    setTranscript: (transcript) => set({ transcript }),
    setError: (error) => set({ error }),
  };
});
