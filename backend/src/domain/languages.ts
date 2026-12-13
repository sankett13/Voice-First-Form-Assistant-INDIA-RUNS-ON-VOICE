/**
 * The languages the product speaks. Adding one means adding it here, its spoken prompts in
 * prompts.ts, its yes/no words in yes-no.ts, and a variant file for each form.
 */
export const LANGUAGES = ["hi", "en", "gu", "mr", "bn", "kn"] as const;
export type Lang = (typeof LANGUAGES)[number];

export const isLang = (value: unknown): value is Lang => typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);

export interface LanguageInfo {
  code: Lang;
  /** The language's name in its own script. */
  name: string;
  english: string;
  /** BCP-47 code Sarvam uses. */
  sarvam: string;
  /** Default Bulbul voice. */
  speaker: string;
  /**
   * What the applicant might say for this language, including its state and common mis-hearings.
   * Latin words must match exactly; the others also match with an ending, as in ગુજરાતીમાં.
   */
  aliases: string[];
}

export const LANGUAGE_INFO: Record<Lang, LanguageInfo> = {
  hi: {
    code: "hi",
    name: "हिन्दी",
    english: "Hindi",
    sarvam: "hi-IN",
    speaker: "ritu",
    aliases: ["hindi", "hindhi", "हिन्दी", "हिंदी", "हिन्दि", "હિન્દી", "હિંદી", "হিন্দি", "ಹಿಂದಿ"],
  },
  en: {
    code: "en",
    name: "English",
    english: "English",
    sarvam: "en-IN",
    speaker: "ritu",
    aliases: ["english", "inglish", "angrezi", "इंग्लिश", "अंग्रेज", "इंग्रजी", "ઇંગ્લિશ", "અંગ્રેજ", "ইংরেজ", "ইংলিশ", "ಇಂಗ್ಲಿಷ್", "ಇಂಗ್ಲೀಷ್"],
  },
  gu: {
    code: "gu",
    name: "ગુજરાતી",
    english: "Gujarati",
    sarvam: "gu-IN",
    speaker: "ritu",
    aliases: ["gujarati", "gujrati", "gujarat", "gujrat", "gujarathi", "gujurati", "गुजरात", "गुजराथ", "ગુજરાત", "ગુજરાથ", "গুজরাট", "গুজরাত", "ಗುಜರಾತ"],
  },
  mr: {
    code: "mr",
    name: "मराठी",
    english: "Marathi",
    sarvam: "mr-IN",
    speaker: "ritu",
    aliases: ["marathi", "मराठी", "મરાઠી", "মারাঠি", "মারাঠী", "ಮರಾಠಿ"],
  },
  bn: {
    code: "bn",
    name: "বাংলা",
    english: "Bengali",
    sarvam: "bn-IN",
    speaker: "ritu",
    aliases: ["bengali", "bangla", "bengla", "bengal", "bangali", "बंगाल", "बांग्ला", "বাংলা", "বাঙালি", "બંગાળ", "બાંગ્લા", "ಬೆಂಗಾಳಿ", "ಬಂಗಾಳಿ"],
  },
  kn: {
    code: "kn",
    name: "ಕನ್ನಡ",
    english: "Kannada",
    sarvam: "kn-IN",
    speaker: "ritu",
    aliases: ["kannada", "kannad", "kanada", "canada", "कन्नड", "कन्नड़", "ಕನ್ನಡ", "કન્નડ", "কন্নড়", "কান্নাডা"],
  },
};

const FROM_SARVAM = new Map<string, Lang>(LANGUAGES.map((lang) => [LANGUAGE_INFO[lang].sarvam.toLowerCase(), lang]));

export function langFromSarvamCode(code: string | null | undefined): Lang | null {
  return code ? (FROM_SARVAM.get(code.toLowerCase()) ?? null) : null;
}

/**
 * Decides the language of a short utterance. The speech model writes in the script of the
 * language it heard, so the script is the strongest signal. Hindi and Marathi share a script,
 * and Latin letters could be any language, so Sarvam's own label decides those.
 */
export function detectLanguage(text: string, sarvamCode?: string | null): Lang | null {
  const count = (pattern: RegExp) => (text.match(pattern) ?? []).length;
  const latin = count(/[A-Za-z]/g);
  const scripts: [Lang | "devanagari", number][] = [
    ["gu", count(/[઀-૿]/g)],
    ["bn", count(/[ঀ-৿]/g)],
    ["kn", count(/[ಀ-೿]/g)],
    ["devanagari", count(/[ऀ-ॿ]/g)],
  ];
  const [script, size] = scripts.reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  const labelled = langFromSarvamCode(sarvamCode);

  if (size === 0 && latin === 0) return labelled;
  if (size === 0 || size < latin) return labelled ?? "en";
  if (script === "devanagari") return labelled === "mr" ? "mr" : "hi";
  return script;
}

/** Where each language's own digits 0–9 start in Unicode. English keeps 0–9. */
const DIGIT_ZERO: Partial<Record<Lang, number>> = { hi: 0x0966, mr: 0x0966, gu: 0x0ae6, bn: 0x09e6, kn: 0x0ce6 };

/**
 * Writes 0–9 in the language's own digits, for showing and printing a form in that language.
 * Answers are stored with 0–9 so they can be checked; only what is drawn on the form changes.
 */
export function toNativeDigits(text: string, lang: Lang): string {
  const zero = DIGIT_ZERO[lang];
  return zero === undefined ? text : text.replace(/[0-9]/g, (digit) => String.fromCodePoint(zero + Number(digit)));
}
