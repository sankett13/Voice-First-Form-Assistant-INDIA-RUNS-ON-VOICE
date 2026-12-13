import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FormRegistry } from "../src/domain/form-registry";
import { UnavailableTts } from "../src/providers/unavailable";
import { AudioStore } from "../src/services/audio-store";
import { FakeTts } from "./helpers";

const registry = new FormRegistry(path.resolve(__dirname, "..", "forms"));
const dirs: string[] = [];
const tmp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audio-store-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => dirs.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

describe("AudioStore", () => {
  it("creates a folder per form and language, one file per question", async () => {
    const dir = tmp();
    const variant = registry.find("scholarship", "hi")!;
    await new AudioStore(new FakeTts(), dir).warmForm(variant);

    const files = fs.readdirSync(path.join(dir, "scholarship", "hi")).sort();
    expect(files).toContain("manifest.json");
    for (const field of variant.fields) expect(files).toContain(`${field.id}.mp3`);
  });

  it("speaks a question only once, then reuses the file", async () => {
    const dir = tmp();
    const tts = new FakeTts();
    const variant = registry.find("scholarship", "en")!;

    const first = await new AudioStore(tts, dir).question(variant, "dob");
    const second = await new AudioStore(tts, dir).question(variant, "dob"); // a fresh store, as after a restart
    expect(first?.url).toBe("/audio/scholarship/en/dob.mp3");
    expect(second?.url).toBe(first?.url);
    expect(tts.calls).toHaveLength(1);
  });

  it("asks for the same question once when requested twice at the same time", async () => {
    const tts = new FakeTts();
    const store = new AudioStore(tts, tmp());
    const variant = registry.find("scholarship", "en")!;
    await Promise.all([store.question(variant, "dob"), store.question(variant, "dob")]);
    expect(tts.calls).toHaveLength(1);
  });

  it("regenerates a question whose text has changed", async () => {
    const dir = tmp();
    const tts = new FakeTts();
    const store = new AudioStore(tts, dir);
    const variant = structuredClone(registry.find("scholarship", "en")!);
    await store.question(variant, "dob");
    variant.fields.find((field) => field.id === "dob")!.question = "A different question?";
    await new AudioStore(tts, dir).question(variant, "dob");
    expect(tts.calls).toHaveLength(2);
    expect(fs.readFileSync(path.join(dir, "scholarship", "en", "dob.mp3"), "utf8")).toContain("A different question?");
  });

  it("stores fixed prompts under _system", async () => {
    const dir = tmp();
    const stored = await new AudioStore(new FakeTts(), dir).system("sayLanguage", "gu");
    expect(stored?.url).toBe("/audio/_system/gu/sayLanguage.mp3");
    expect(fs.existsSync(path.join(dir, "_system", "gu", "sayLanguage.mp3"))).toBe(true);
  });

  it("returns null instead of failing when speech is not set up", async () => {
    const store = new AudioStore(new UnavailableTts(), tmp());
    expect(await store.question(registry.find("scholarship", "en")!, "dob")).toBeNull();
  });
});
