/** Shared by every speech-recognition engine. */
import type { Lang } from "@/i18n/languages";

export type RecognitionError =
  | "no-speech"
  | "not-allowed"
  | "service-not-allowed"
  | "audio-capture"
  | "network"
  | "language-not-supported"
  | "unsupported"
  | "unknown";

export const KNOWN_ERRORS: readonly string[] = [
  "no-speech",
  "not-allowed",
  "service-not-allowed",
  "audio-capture",
  "network",
  "language-not-supported",
];

/** "auto" lets Whisper work out the language. Only the Groq engine can do that. */
export type SpeechLang = Lang | "auto";

export interface ListenOptions {
  lang: SpeechLang;
  /** Keep listening through pauses until stop() is called. */
  continuous: boolean;
  /** Stop automatically after this long with nothing new, once something is heard. */
  silenceMs?: number;
  onStart(): void;
  /** Called repeatedly with everything heard so far. */
  onTranscript(transcript: string, isFinal: boolean): void;
  /** With lang "auto": the language Whisper reported, such as "hindi". */
  onDetectedLanguage?(language: string | undefined): void;
  onError(error: RecognitionError): void;
  /** Always called last, after success or failure. */
  onEnd(): void;
}

export interface ListenSession {
  /** Stop listening and keep what was heard. */
  stop(): void;
  /** Stop listening and discard it, without further callbacks. */
  cancel(): void;
}
