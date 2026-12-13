import type { Lang } from "@/i18n/languages";
import { api } from "../client";
import type { SpeechItem } from "../types";

export interface Transcription {
  transcript: string;
  languageCode: string | null;
  languageProbability: number | null;
}

/** Plain speech calls. The conversation calls already transcribe and speak for you. */
export const speechService = {
  async transcribe(audio: Blob, lang: Lang | "unknown" = "unknown"): Promise<Transcription> {
    const form = new FormData();
    form.append("audio", audio, "clip.webm");
    form.append("lang", lang);
    return (await api.post<Transcription>("/speech/transcribe", form)).data;
  },
  async synthesize(text: string, lang: Lang): Promise<SpeechItem> {
    return (await api.post<SpeechItem>("/speech/synthesize", { text, lang })).data;
  },
};
