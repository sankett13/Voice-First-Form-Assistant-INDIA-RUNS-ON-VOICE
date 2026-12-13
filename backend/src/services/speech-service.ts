import type { FormVariant } from "../domain/form-schema";
import type { Lang } from "../domain/languages";
import { promptText, type PromptKey } from "../domain/prompts";
import { AppError } from "../lib/errors";
import { logger } from "../lib/logger";
import type { SttInput, SttProvider, SttResult } from "../providers/stt/types";
import type { TtsProvider } from "../providers/tts/types";
import type { AudioStore } from "./audio-store";

/** Audio the browser can play: a saved file (url) or a one-off clip (base64). */
export interface AudioRef {
  url?: string;
  base64?: string;
  mimeType: string;
}

/** One thing to say: always shown as text, played as audio when there is any. */
export interface SpeechItem {
  text: string;
  lang: Lang;
  fieldId?: string;
  audio: AudioRef | null;
}

export interface Capabilities {
  stt: boolean;
  tts: boolean;
  llm: boolean;
  /** A card photo can be read to fill the form. */
  cards: boolean;
}

/** Everything spoken or heard goes through here. */
export class SpeechService {
  private readonly warming = new Set<Promise<void>>();

  constructor(
    private readonly stt: SttProvider,
    private readonly tts: TtsProvider,
    private readonly store: AudioStore,
  ) {}

  get sttAvailable() {
    return this.stt.available;
  }

  get ttsAvailable() {
    return this.tts.available;
  }

  transcribe(input: SttInput): Promise<SttResult> {
    return this.stt.transcribe(input);
  }

  /** A fixed prompt, with its audio saved on disk after the first time. */
  async system(key: PromptKey, lang: Lang): Promise<SpeechItem> {
    const audio = await this.store.system(key, lang);
    return { text: promptText(key, lang), lang, audio };
  }

  /** A form question, with its audio saved under the form's folder. */
  async question(variant: FormVariant, fieldId: string): Promise<SpeechItem> {
    const field = variant.fields.find((candidate) => candidate.id === fieldId);
    if (!field) throw AppError.notFound("field_not_found", `No field "${fieldId}" in this form.`);
    const audio = await this.store.question(variant, fieldId);
    return { text: field.question, lang: variant.language, fieldId, audio };
  }

  /**
   * Text that is only known now, such as reading back an answer. It contains the applicant's
   * words, so the audio is returned inline and never written to disk.
   */
  async dynamic(text: string, lang: Lang): Promise<SpeechItem> {
    if (!this.tts.available) return { text, lang, audio: null };
    try {
      const result = await this.tts.synthesize({ text, lang });
      return { text, lang, audio: { base64: result.audio.toString("base64"), mimeType: result.mimeType } };
    } catch (error) {
      logger.warn("Could not speak a read-back", { message: error instanceof Error ? error.message : String(error) });
      return { text, lang, audio: null };
    }
  }

  /** Starts saving a form's question audio without making the caller wait for all of it. */
  warmInBackground(variant: FormVariant) {
    const job: Promise<void> = this.store
      .warmForm(variant)
      .catch((error) => logger.warn("Audio warm-up failed", { form: variant.formId, message: String(error) }))
      .finally(() => this.warming.delete(job));
    this.warming.add(job);
  }

  /** Resolves when background audio generation has finished. Used by tests and by shutdown. */
  async idle(): Promise<void> {
    while (this.warming.size) await Promise.all([...this.warming]);
  }
}
