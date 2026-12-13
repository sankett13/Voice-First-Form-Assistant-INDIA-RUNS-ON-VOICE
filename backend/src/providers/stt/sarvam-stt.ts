import type { AxiosInstance } from "axios";
import { LANGUAGE_INFO } from "../../domain/languages";
import { toUpstreamError } from "../sarvam-client";
import type { SttInput, SttProvider, SttResult } from "./types";

interface SarvamSttResponse {
  transcript?: string;
  language_code?: string | null;
  language_probability?: number | null;
}

/** Sarvam Saaras over REST: one request per short answer (the API takes up to 30 seconds of audio). */
export class SarvamStt implements SttProvider {
  readonly available = true;

  constructor(
    private readonly client: AxiosInstance,
    private readonly model: string,
  ) {}

  async transcribe({ audio, mimeType, filename, language }: SttInput): Promise<SttResult> {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: mimeType }), filename ?? "answer.webm");
    form.append("model", this.model);
    form.append("mode", "transcribe");
    form.append("language_code", language === "unknown" ? "unknown" : LANGUAGE_INFO[language].sarvam);

    try {
      const { data } = await this.client.post<SarvamSttResponse>("/speech-to-text", form);
      return {
        transcript: (data.transcript ?? "").trim(),
        languageCode: data.language_code ?? null,
        languageProbability: data.language_probability ?? null,
      };
    } catch (error) {
      throw toUpstreamError("stt", error);
    }
  }
}
