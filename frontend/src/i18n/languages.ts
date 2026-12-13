/** The languages the app speaks, understands and prints. Detection and matching happen on the server. */
export const LANGUAGES = ["hi", "en", "gu", "mr", "bn", "kn"] as const;
export type Lang = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Lang, string> = {
  hi: "हिन्दी",
  en: "English",
  gu: "ગુજરાતી",
  mr: "मराठी",
  bn: "বাংলা",
  kn: "ಕನ್ನಡ",
};

export const LANGUAGE_ENGLISH: Record<Lang, string> = {
  hi: "Hindi",
  en: "English",
  gu: "Gujarati",
  mr: "Marathi",
  bn: "Bengali",
  kn: "Kannada",
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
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
