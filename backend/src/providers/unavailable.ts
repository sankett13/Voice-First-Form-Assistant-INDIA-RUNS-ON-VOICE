import { AppError } from "../lib/errors";
import type { SttProvider } from "./stt/types";
import type { TtsProvider } from "./tts/types";

/** Used when no speech key is set. The API still works; answers are typed and nothing is spoken. */
export class UnavailableStt implements SttProvider {
  readonly available = false;
  async transcribe(): Promise<never> {
    throw AppError.unavailable("stt_not_configured", "Speech input is not set up on this server. Please type instead.");
  }
}

export class UnavailableTts implements TtsProvider {
  readonly available = false;
  readonly voiceId = "none";
  async synthesize(): Promise<never> {
    throw AppError.unavailable("tts_not_configured", "Spoken audio is not set up on this server.");
  }
}
