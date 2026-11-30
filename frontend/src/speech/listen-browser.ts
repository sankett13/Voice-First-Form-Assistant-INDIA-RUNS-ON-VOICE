/** Engine 1: the browser's built-in speech recognition (Chrome, Safari). */
import { BROWSER_SPEECH_CODES } from "@/i18n/languages";
import { KNOWN_ERRORS, type ListenOptions, type ListenSession, type RecognitionError } from "./recognition-types";

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => BrowserRecognition;

function getConstructor(): RecognitionConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export function isBrowserEngineSupported(): boolean {
  return getConstructor() !== undefined;
}

export function listenWithBrowser(options: ListenOptions): ListenSession | null {
  const Recognition = getConstructor();
  if (!Recognition) {
    options.onError("unsupported");
    options.onEnd();
    return null;
  }

  if (options.lang === "auto") {
    // The browser cannot work out the language by itself.
    options.onError("language-not-supported");
    options.onEnd();
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = BROWSER_SPEECH_CODES[options.lang];
  recognition.continuous = options.continuous;
  recognition.interimResults = true;

  let heard = false;
  let failed = false;
  let lastTranscript = "";
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;

  recognition.onstart = () => options.onStart();
  recognition.onresult = (event) => {
    const results = Array.from(event.results);
    const transcript = results
      .map((result) => result[0].transcript.trim())
      .join(" ")
      .trim();
    if (!transcript) return;
    heard = true;
    if (options.silenceMs && transcript !== lastTranscript) {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => recognition.stop(), options.silenceMs);
    }
    lastTranscript = transcript;
    options.onTranscript(transcript, results.every((result) => result.isFinal));
  };
  recognition.onerror = (event) => {
    if (event.error === "aborted") return;
    failed = true;
    options.onError(
      KNOWN_ERRORS.includes(event.error) ? (event.error as RecognitionError) : "unknown",
    );
  };
  recognition.onend = () => {
    clearTimeout(silenceTimer);
    // Some browsers end silently when nothing was said.
    if (!heard && !failed) options.onError("no-speech");
    options.onEnd();
  };

  try {
    recognition.start();
  } catch {
    options.onError("unknown");
    options.onEnd();
    return null;
  }

  return {
    stop: () => recognition.stop(),
    cancel: () => {
      clearTimeout(silenceTimer);
      recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null;
      recognition.abort();
    },
  };
}
