/**
 * Generates the audio for every form question and fixed prompt ahead of time, so the first
 * applicant never waits for speech synthesis. Needs SARVAM_API_KEY. Safe to re-run: only
 * missing or changed files are generated.
 *
 *   npm run audio:warm
 */
import { loadConfig } from "../src/config/env";
import { buildContainer } from "../src/container";
import { LANGUAGES } from "../src/domain/languages";
import { PROMPTS, type PromptKey } from "../src/domain/prompts";
import { AudioStore } from "../src/services/audio-store";
import { SarvamTts } from "../src/providers/tts/sarvam-tts";
import { createSarvamClient } from "../src/providers/sarvam-client";

async function main() {
  const config = loadConfig();
  if (!config.SARVAM_API_KEY) {
    console.error("SARVAM_API_KEY is not set. Add it to backend/.env first.");
    process.exit(1);
  }
  const { forms } = buildContainer(config);
  const store = new AudioStore(new SarvamTts(createSarvamClient(config.SARVAM_API_KEY), config.SARVAM_TTS_MODEL), config.audioDir);

  let missing = 0;
  for (const { formId } of forms.list()) {
    for (const lang of LANGUAGES) {
      const variant = forms.find(formId, lang);
      if (!variant) continue;
      await store.warmForm(variant);
      console.log(`ok  ${formId}/${lang}  (${variant.fields.length} questions)`);
    }
  }
  for (const key of Object.keys(PROMPTS) as PromptKey[]) {
    for (const lang of LANGUAGES) {
      if (!(await store.system(key, lang))) missing += 1;
    }
    console.log(`ok  _system/${key}`);
  }
  if (missing) {
    console.error(`${missing} files could not be generated.`);
    process.exit(1);
  }
}

void main();
