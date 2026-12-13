import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { FormVariant } from "../domain/form-schema";
import { LANGUAGE_INFO, type Lang } from "../domain/languages";
import { PROMPTS, type PromptKey } from "../domain/prompts";
import { logger } from "../lib/logger";
import type { TtsProvider } from "../providers/tts/types";

export interface StoredAudio {
  /** Path under the static /audio route, such as /audio/scholarship/hi/dob.mp3. */
  url: string;
  mimeType: string;
}

type Manifest = Record<string, string>;

const CONCURRENCY = 3;

/**
 * Question audio, saved to disk the first time it is spoken.
 *
 *   <audioDir>/<formId>/<lang>/<fieldId>.mp3     one folder per form and language
 *   <audioDir>/_system/<lang>/<promptKey>.mp3    fixed prompts such as "say your language"
 *   <audioDir>/<folder>/manifest.json            hash of the text and voice behind each file
 *
 * The next time, the file is served directly and the speech service is not called. If the
 * question text or the voice changes, the hash differs and that one file is regenerated.
 * Only fixed texts are stored here, never an applicant's answers.
 */
export class AudioStore {
  /** One load per folder, even when several questions are generated at once. */
  private readonly manifests = new Map<string, Promise<Manifest>>();
  private readonly loaded = new Map<string, Manifest>();
  private readonly inflight = new Map<string, Promise<StoredAudio | null>>();
  /** Writes to one folder's manifest go one at a time. */
  private readonly manifestWrites = new Map<string, Promise<void>>();

  constructor(
    private readonly tts: TtsProvider,
    readonly rootDir: string,
  ) {}

  get available(): boolean {
    return this.tts.available;
  }

  private hash(text: string, lang: Lang): string {
    return createHash("sha1").update(`${this.tts.voiceId}|${LANGUAGE_INFO[lang].speaker}|${lang}|${text}`).digest("hex");
  }

  private manifest(folder: string): Promise<Manifest> {
    let pending = this.manifests.get(folder);
    if (!pending) {
      pending = (async () => {
        let manifest: Manifest = {};
        try {
          manifest = JSON.parse(await fs.readFile(path.join(this.rootDir, folder, "manifest.json"), "utf8")) as Manifest;
        } catch {
          // No manifest yet: nothing has been generated for this folder.
        }
        this.loaded.set(folder, manifest);
        return manifest;
      })();
      this.manifests.set(folder, pending);
    }
    return pending;
  }

  private saveManifest(folder: string): Promise<void> {
    const previous = this.manifestWrites.get(folder) ?? Promise.resolve();
    const next = previous.then(async () => {
      const manifest = this.loaded.get(folder) ?? {};
      const file = path.join(this.rootDir, folder, "manifest.json");
      await fs.writeFile(`${file}.tmp`, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
      await fs.rename(`${file}.tmp`, file);
    });
    this.manifestWrites.set(folder, next.catch(() => {}));
    return next;
  }

  /** Makes sure one audio file exists and is current. Returns null if speech is not available. */
  async ensure(folder: string, name: string, text: string, lang: Lang): Promise<StoredAudio | null> {
    const relative = `${folder}/${name}.mp3`;
    const stored: StoredAudio = { url: `/audio/${relative}`, mimeType: "audio/mpeg" };
    const wanted = this.hash(text, lang);

    const manifest = await this.manifest(folder);
    const file = path.join(this.rootDir, folder, `${name}.mp3`);
    if (manifest[name] === wanted && (await exists(file))) return stored;
    if (!this.tts.available) return null;

    const key = `${relative}:${wanted}`;
    const running = this.inflight.get(key);
    if (running) return running;

    const job = (async (): Promise<StoredAudio | null> => {
      try {
        const result = await this.tts.synthesize({ text, lang });
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(`${file}.tmp`, result.audio);
        await fs.rename(`${file}.tmp`, file);
        manifest[name] = wanted;
        await this.saveManifest(folder);
        return stored;
      } catch (error) {
        // A missing clip never stops the flow: the question is shown as text.
        logger.warn("Could not generate audio", { file: relative, message: error instanceof Error ? error.message : String(error) });
        return null;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, job);
    return job;
  }

  question(variant: FormVariant, fieldId: string): Promise<StoredAudio | null> {
    const field = variant.fields.find((candidate) => candidate.id === fieldId);
    if (!field) return Promise.resolve(null);
    return this.ensure(`${variant.formId}/${variant.language}`, field.id, field.question, variant.language);
  }

  system(key: PromptKey, lang: Lang): Promise<StoredAudio | null> {
    return this.ensure(`_system/${lang}`, key, PROMPTS[key][lang], lang);
  }

  /**
   * Generates every question of a form in a language. The first time a form is used this
   * creates its folder; afterwards it only checks the manifest.
   */
  async warmForm(variant: FormVariant): Promise<void> {
    const queue = [...variant.fields];
    const worker = async () => {
      for (let field = queue.shift(); field; field = queue.shift()) await this.question(variant, field.id);
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  }
}

async function exists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}
