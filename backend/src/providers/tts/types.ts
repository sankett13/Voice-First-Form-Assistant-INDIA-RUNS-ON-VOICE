import type { Lang } from "../../domain/languages";

export interface TtsInput {
  text: string;
  lang: Lang;
}

export interface TtsResult {
  audio: Buffer;
  mimeType: string;
  /** File extension without the dot, for saving to disk. */
  extension: string;
}

/** Turns text into speech. */
export interface TtsProvider {
  readonly available: boolean;
  /** An identifier of the voice settings, so changing them regenerates saved audio. */
  readonly voiceId: string;
  synthesize(input: TtsInput): Promise<TtsResult>;
}
