/**
 * Speech recognition for any browser. Recordings go to Groq's Whisper first. If Groq
 * cannot be reached, the browser's own recognition (Chrome, Safari) takes over.
 */
import { isBrowserEngineSupported, listenWithBrowser } from "./listen-browser";
import { isRecordingSupported, listenWithGroq, primeRecording } from "./listen-groq";
import type { ListenOptions, ListenSession, RecognitionError } from "./recognition-types";

export type { ListenOptions, ListenSession, RecognitionError, SpeechLang } from "./recognition-types";

const FAILED_KEY = "speech-engine-groq-failed";

/** Errors that mean Groq cannot be reached or is not set up, however many times we try. */
const SWITCH_ERRORS: readonly RecognitionError[] = ["network", "service-not-allowed"];

let groqFailed = false;

function rememberedFailure(): boolean {
  if (groqFailed) return true;
  try {
    groqFailed = sessionStorage.getItem(FAILED_KEY) === "1";
  } catch {
    // Storage can be blocked; the in-memory flag is enough.
  }
  return groqFailed;
}

function markGroqFailed() {
  groqFailed = true;
  try {
    sessionStorage.setItem(FAILED_KEY, "1");
  } catch {
    // See above.
  }
}

/** Brave has the speech API but no Google service behind it, so it always fails. */
function isBrave(): boolean {
  return typeof navigator !== "undefined" && "brave" in navigator;
}

function browserEngineUsable(): boolean {
  return isBrowserEngineSupported() && !isBrave();
}

export function isRecognitionSupported(): boolean {
  return isRecordingSupported() || isBrowserEngineSupported();
}

/** Call from a tap or click so the browser allows audio capture later. */
export function primeAudio(): void {
  primeRecording();
}

export function listen(options: ListenOptions): ListenSession | null {
  // Groq first. The browser's own engine only steps in once Groq has failed, and it
  // cannot detect a language, so "auto" always goes to Groq.
  const groqUsable = isRecordingSupported() && (options.lang === "auto" || !rememberedFailure());
  if (!groqUsable) return listenWithBrowser(options);

  let current: ListenSession | null = null;
  let cancelled = false;
  let switching = false;

  current = listenWithGroq({
    ...options,
    onError: (error) => {
      if (options.lang !== "auto" && SWITCH_ERRORS.includes(error) && browserEngineUsable()) {
        // Hold the error back. The applicant is asked again, this time through the browser.
        markGroqFailed();
        switching = true;
        return;
      }
      options.onError(error);
    },
    onEnd: () => {
      if (!switching) return options.onEnd();
      if (cancelled) return;
      switching = false;
      current = listenWithBrowser(options);
    },
  });

  return {
    stop: () => current?.stop(),
    cancel: () => {
      cancelled = true;
      current?.cancel();
    },
  };
}
