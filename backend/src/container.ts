import type { Config } from "./config/env";
import { FormRegistry } from "./domain/form-registry";
import { logger } from "./lib/logger";
import { LangChainInterpreter, type LlmSettings } from "./providers/llm/langchain-interpreter";
import { RuleInterpreter } from "./providers/llm/rule-interpreter";
import type { AnswerInterpreter } from "./providers/llm/types";
import { createSarvamClient } from "./providers/sarvam-client";
import { SarvamStt } from "./providers/stt/sarvam-stt";
import type { SttProvider } from "./providers/stt/types";
import { SarvamTts } from "./providers/tts/sarvam-tts";
import type { TtsProvider } from "./providers/tts/types";
import { UnavailableStt, UnavailableTts } from "./providers/unavailable";
import { AudioStore } from "./services/audio-store";
import { ConversationService } from "./services/conversation-service";
import { loadSheetCss } from "./services/document-service";
import { SessionStore } from "./services/session-store";
import { SpeechService } from "./services/speech-service";

export interface Container {
  config: Config;
  forms: FormRegistry;
  sessions: SessionStore;
  speech: SpeechService;
  conversation: ConversationService;
  sheetCss: string;
}

/** The pieces a test can replace: speech and language-model providers. */
export interface ProviderOverrides {
  stt?: SttProvider;
  tts?: TtsProvider;
  interpreter?: AnswerInterpreter;
}

/** The chosen provider's settings, or null when its key is missing. The other key is never used instead. */
export function llmSettings(config: Config): LlmSettings | null {
  if (config.LLM_PROVIDER === "openai") {
    const { OPENAI_API_KEY: apiKey, OPENAI_MODEL: model, OPENAI_REASONING_EFFORT: reasoningEffort } = config;
    return apiKey ? { provider: "openai", apiKey, model, reasoningEffort } : null;
  }
  const { GROQ_API_KEY: apiKey, GROQ_MODEL: model, GROQ_REASONING_EFFORT: reasoningEffort } = config;
  return apiKey ? { provider: "groq", apiKey, model, reasoningEffort } : null;
}

/** Wires the app. Real providers are used when their keys are set; otherwise the API still runs. */
export function buildContainer(config: Config, overrides: ProviderOverrides = {}): Container {
  const sarvam = config.SARVAM_API_KEY ? createSarvamClient(config.SARVAM_API_KEY) : null;
  const stt = overrides.stt ?? (sarvam ? new SarvamStt(sarvam, config.SARVAM_STT_MODEL) : new UnavailableStt());
  const tts = overrides.tts ?? (sarvam ? new SarvamTts(sarvam, config.SARVAM_TTS_MODEL) : new UnavailableTts());
  const llm = llmSettings(config);
  const interpreter = overrides.interpreter ?? (llm ? new LangChainInterpreter(llm) : new RuleInterpreter());

  if (!stt.available) logger.warn("SARVAM_API_KEY is not set: speech input is off, answers must be typed.");
  if (!tts.available) logger.warn("SARVAM_API_KEY is not set: nothing will be spoken, questions are shown as text.");
  if (!interpreter.smart) {
    const keyName = config.LLM_PROVIDER === "openai" ? "OPENAI_API_KEY" : "GROQ_API_KEY";
    logger.warn(`${keyName} is not set: answers are read with plain rules instead of the language model.`);
  } else if (llm && !overrides.interpreter) {
    logger.info(`Answers are read by ${llm.model} on ${llm.provider}.`);
  }

  const forms = new FormRegistry(config.formsDir);
  const sessions = new SessionStore(config.SESSION_TTL_MINUTES * 60_000);
  const speech = new SpeechService(stt, tts, new AudioStore(tts, config.audioDir));
  const conversation = new ConversationService(sessions, forms, speech, interpreter);

  return { config, forms, sessions, speech, conversation, sheetCss: loadSheetCss() };
}
