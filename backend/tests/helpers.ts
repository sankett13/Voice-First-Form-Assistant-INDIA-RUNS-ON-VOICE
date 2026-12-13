import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Express } from "express";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config/env";
import { buildContainer, type Container } from "../src/container";
import type { SttInput, SttProvider, SttResult } from "../src/providers/stt/types";
import type { TtsInput, TtsProvider, TtsResult } from "../src/providers/tts/types";
import type { AnswerInterpreter } from "../src/providers/llm/types";

/** A "recording" in tests is just the words, as bytes. The fake transcribes them back. */
export const speak = (words: string) => Buffer.from(words, "utf8");

export class FakeStt implements SttProvider {
  readonly available = true;
  calls: SttInput[] = [];
  /** What the service claims to have detected, for language detection. */
  languageCode: string | null = null;
  async transcribe(input: SttInput): Promise<SttResult> {
    this.calls.push(input);
    return { transcript: input.audio.toString("utf8"), languageCode: this.languageCode, languageProbability: 0.9 };
  }
}

export class FakeTts implements TtsProvider {
  readonly available = true;
  readonly voiceId = "fake-voice";
  calls: TtsInput[] = [];
  async synthesize(input: TtsInput): Promise<TtsResult> {
    this.calls.push(input);
    return { audio: Buffer.from(`audio:${input.lang}:${input.text}`), mimeType: "audio/mpeg", extension: "mp3" };
  }
}

export interface TestApp {
  app: Express;
  container: Container;
  stt: FakeStt;
  tts: FakeTts;
  audioDir: string;
  cleanup(): Promise<void>;
}

export function makeApp(options: { interpreter?: AnswerInterpreter } = {}): TestApp {
  const audioDir = fs.mkdtempSync(path.join(os.tmpdir(), "formsaathi-audio-"));
  const config = loadConfig({ AUDIO_DIR: audioDir, NODE_ENV: "test" } as NodeJS.ProcessEnv);
  const stt = new FakeStt();
  const tts = new FakeTts();
  const container = buildContainer(config, { stt, tts, interpreter: options.interpreter });
  return {
    app: createApp(container),
    container,
    stt,
    tts,
    audioDir,
    cleanup: async () => {
      await container.speech.idle();
      fs.rmSync(audioDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    },
  };
}
