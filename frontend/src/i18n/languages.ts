/** The three languages the demo understands, speaks and prints. */
export const LANGUAGES = ["hi", "en", "gu"] as const;
export type Lang = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Lang, string> = {
  hi: "हिन्दी",
  en: "English",
  gu: "ગુજરાતી",
};

/** Codes for the browser's own speech recognition. */
export const BROWSER_SPEECH_CODES: Record<Lang, string> = {
  hi: "hi-IN",
  en: "en-IN",
  gu: "gu-IN",
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

/** Whisper reports the language it heard as an English word. */
export function langFromWhisperName(name: string | undefined): Lang | null {
  switch (name?.toLowerCase()) {
    case "hindi":
      return "hi";
    case "english":
      return "en";
    case "gujarati":
      return "gu";
    default:
      return null;
  }
}

/**
 * Decides the language of a short utterance. Whisper writes what it heard in the script
 * of the language it picked, so the script is the strongest signal; its own label breaks
 * the tie for Latin letters.
 */
export function detectLanguage(text: string, whisperLanguage: string | undefined): Lang | null {
  const count = (pattern: RegExp) => (text.match(pattern) ?? []).length;
  const gujarati = count(/[઀-૿]/g);
  const devanagari = count(/[ऀ-ॿ]/g);
  const latin = count(/[A-Za-z]/g);
  if (gujarati === 0 && devanagari === 0 && latin === 0) return null;
  if (gujarati > devanagari && gujarati >= latin) return "gu";
  if (devanagari >= gujarati && devanagari >= latin) return "hi";
  return langFromWhisperName(whisperLanguage) ?? "en";
}
