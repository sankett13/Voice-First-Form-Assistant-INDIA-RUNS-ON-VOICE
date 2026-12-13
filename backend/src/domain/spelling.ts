/**
 * Speech-to-text picks its own spelling of a name ("Sheikh" for "Shaikh"). When an applicant
 * says a name that is already on the form, from a document or an earlier yes, the spelling
 * there is kept. Only a name that sounds different replaces it. Typed text is never touched.
 */
import type { Answer } from "./session";

/** Long and short vowel signs that are heard alike, in the Indian scripts used here. */
const SHORT_VOWEL: Record<string, string> = {
  "ी": "ि", "ू": "ु", "ई": "इ", "ऊ": "उ",
  "ી": "િ", "ૂ": "ુ", "ઈ": "ઇ", "ઊ": "ઉ",
  "ী": "ি", "ূ": "ু", "ঈ": "ই", "ঊ": "উ",
  "ೀ": "ಿ", "ೂ": "ು", "ಈ": "ಇ", "ಊ": "ಉ",
};
const NUKTA = /[़়઼಼]/g;

/** Roughly how a name sounds: spaces and the usual spelling variations are ignored. */
export function soundKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(NUKTA, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]/gu, "")
    .replace(/./gu, (char) => SHORT_VOWEL[char] ?? char)
    .replace(/ai|ay|ei|ey/g, "E")
    .replace(/ee/g, "i")
    .replace(/oo|ou|o/g, "u")
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/([a-z])\1+/g, "$1");
}

/** True when letters are spelled out one by one, which is a request for that exact spelling. */
export const isSpelledOut = (said: string) => /(?<!\p{L})\p{L}(?:[\s.,-]+\p{L}(?!\p{L})){2,}/u.test(said);

const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** The answer with every part that sounds like a known name written the known way. */
export function keepSpelling(answer: Answer, known: Answer[]): Answer {
  const bySound = new Map<string, Answer>();
  for (const name of known) {
    const user = words(name.user);
    const form = words(name.form);
    if (user.length === form.length) user.forEach((word, i) => bySound.set(soundKey(word), { user: word, form: form[i] }));
    bySound.set(soundKey(name.user), name);
  }

  const whole = bySound.get(soundKey(answer.user));
  if (whole) return whole;

  const user = words(answer.user);
  const form = words(answer.form);
  // Word by word needs the two scripts to line up.
  if (user.length !== form.length) return answer;
  const result: Answer[] = [];
  for (let from = 0; from < user.length; ) {
    // Longest first, so "Lakshmi Narayan" finds a name written as one word.
    let to = user.length;
    let match: Answer | undefined;
    for (; to > from && !match; to -= 1) match = bySound.get(soundKey(user.slice(from, to).join(" ")));
    result.push(match ?? { user: user[from], form: form[from] });
    from = match ? to + 1 : from + 1;
  }
  return { user: result.map((part) => part.user).join(" "), form: result.map((part) => part.form).join(" ") };
}
