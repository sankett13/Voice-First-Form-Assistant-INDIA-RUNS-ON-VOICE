import type { Lang } from "../../domain/languages";

export interface SttInput {
  audio: Buffer;
  mimeType: string;
  filename?: string;
  /** "unknown" asks the service to detect the language. */
  language: Lang | "unknown";
}

export interface SttResult {
  transcript: string;
  /** BCP-47 code the service reports, such as "hi-IN". */
  languageCode: string | null;
  languageProbability: number | null;
}

/** Turns recorded speech into text. Swap the implementation without touching the engine. */
export interface SttProvider {
  /** False when no key is set; callers then fall back to typing. */
  readonly available: boolean;
  transcribe(input: SttInput): Promise<SttResult>;
}
