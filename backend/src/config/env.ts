import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/** A key left at its example placeholder counts as not set. */
const key = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed && !/^your_.*_here$/i.test(trimmed) ? trimmed : undefined;
  });

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  SARVAM_API_KEY: key,
  SARVAM_STT_MODEL: z.string().default("saaras:v4"),
  SARVAM_TTS_MODEL: z.string().default("bulbul:v3"),
  /** Which company reads the answers: groq or openai. Only that one's settings are used. */
  LLM_PROVIDER: z.enum(["groq", "openai"]).default("groq"),
  GROQ_API_KEY: key,
  GROQ_MODEL: z.string().default("openai/gpt-oss-20b"),
  /** GPT OSS is a reasoning model; low keeps answers fast. */
  GROQ_REASONING_EFFORT: z.enum(["low", "medium", "high"]).default("low"),
  OPENAI_API_KEY: key,
  OPENAI_MODEL: z.string().default("gpt-6-luna"),
  OPENAI_REASONING_EFFORT: z.enum(["none", "low", "medium", "high"]).default("low"),
  AUDIO_DIR: z.string().default("storage/audio"),
  SESSION_TTL_MINUTES: z.coerce.number().positive().default(30),
  FORMS_DIR: z.string().default("forms"),
});

export type Env = z.infer<typeof schema>;

export interface Config extends Omit<Env, "CORS_ORIGIN" | "AUDIO_DIR" | "FORMS_DIR"> {
  corsOrigins: string[];
  /** Absolute path of the folder that holds saved question audio. */
  audioDir: string;
  /** Absolute path of the folder with forms/<formId>/<lang>.json. */
  formsDir: string;
}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.parse(source);
  const { CORS_ORIGIN, AUDIO_DIR, FORMS_DIR, ...rest } = parsed;
  return {
    ...rest,
    corsOrigins: CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean),
    audioDir: path.resolve(AUDIO_DIR),
    formsDir: path.resolve(FORMS_DIR),
  };
}
