import type { AxiosInstance } from "axios";
import { LANGUAGE_INFO } from "../../domain/languages";
import { AppError } from "../../lib/errors";
import { toUpstreamError } from "../sarvam-client";
import type { TtsInput, TtsProvider, TtsResult } from "./types";

const MAX_CHARACTERS = 2500;

/** Sarvam Bulbul over REST. Question audio is generated once and saved, so streaming gains nothing. */
export class SarvamTts implements TtsProvider {
  readonly available = true;
  readonly voiceId: string;

  constructor(
    private readonly client: AxiosInstance,
    private readonly model: string,
  ) {
    this.voiceId = `${model}`;
  }

  async synthesize({ text, lang }: TtsInput): Promise<TtsResult> {
    const trimmed = text.trim();
    if (!trimmed) throw AppError.badRequest("empty_text", "There is nothing to say.");
    if (trimmed.length > MAX_CHARACTERS) throw AppError.badRequest("text_too_long", "That text is too long to speak.");

    try {
      const { data } = await this.client.post<{ audios?: string[] }>("/text-to-speech", {
        text: trimmed,
        language_code: LANGUAGE_INFO[lang].sarvam,
        speaker: LANGUAGE_INFO[lang].speaker,
        model: this.model,
        output_audio_codec: "mp3",
        speech_sample_rate: 22050,
      });
      const base64 = data.audios?.[0];
      if (!base64) throw new Error("Sarvam returned no audio");
      return { audio: Buffer.from(base64, "base64"), mimeType: "audio/mpeg", extension: "mp3" };
    } catch (error) {
      throw error instanceof AppError ? error : toUpstreamError("tts", error);
    }
  }
}
