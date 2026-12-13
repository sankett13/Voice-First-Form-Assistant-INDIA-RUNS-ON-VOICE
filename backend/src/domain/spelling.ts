/**
 * Speech-to-text picks its own spelling of a name ("Sheikh" for "Shaikh"). When an applicant
 * says a name that is already on the form, from a document or an earlier yes, the spelling
 * there is kept. Only a name that sounds different replaces it. Letters spelled out by the
 * applicant win over both. Typed text is never touched.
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
    .replace(/([a-z])\1+/g, "$1")
    // Mohammed, Muhammad, Mohamad and Mohamed are one name, and so are Shaikh, Sheikh and Shaik.
    .replace(/muham[ae]d/g, "muhamed")
    .replace(/shEk(?!h)/g, "shEkh");
}

/** Only the consonants: for telling that a name is the same one when its spacing changed too. */
const skeleton = (name: string) =>
  soundKey(name)
    .replace(/[aeiouyE\p{M}]/gu, "")
    .replace(/j/g, "z")
    .replace(/(.)\1+/gu, "$1");

/** Each run of letters said one by one. */
const LETTER_RUN = /(?<!\p{L})\p{L}(?:[\s.,-]+\p{L}(?!\p{L})){2,}/gu;

const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** The answer with every part that sounds like a known name written the known way. */
export function keepSpelling(answer: Answer, known: Answer[]): Answer {
  const bySound = new Map<string, Answer>();
  const bySkeleton = new Map<string, Answer>();
  for (const name of known) {
    const user = words(name.user);
    const form = words(name.form);
    const parts = user.length === form.length ? user.map((word, i) => ({ user: word, form: form[i] })) : [];
    for (const part of [...parts, name]) {
      bySound.set(soundKey(part.user), part);
      bySkeleton.set(skeleton(part.user), part);
    }
  }

  // Loose matching only when the spacing differs, as in "Sarfaraz Nawaz" for "Sarfraznawaz".
  // Between single words a vowel is a real difference: "Patel" and "Patil".
  const find = (said: string) => {
    const loose = bySkeleton.get(skeleton(said));
    return bySound.get(soundKey(said)) ?? (loose && words(loose.user).length !== words(said).length ? loose : undefined);
  };

  const whole = find(answer.user);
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
    for (; to > from && !match; to -= 1) match = find(user.slice(from, to).join(" "));
    result.push(match ?? { user: user[from], form: form[from] });
    from = match ? to + 1 : from + 1;
  }
  return { user: result.map((part) => part.user).join(" "), form: result.map((part) => part.form).join(" ") };
}

type Names = Record<string, Answer>;

/**
 * The same words in the same order, only divided differently between the boxes, as in
 * "Mohammed Sahal is my first name". The known letters are moved; none are taken from speech.
 * Null when the reply is anything else.
 */
function redivide(order: string[], answers: Names, known: Names): Names | null {
  const before = order.flatMap((id) => (known[id] ? [{ id, user: words(known[id].user), form: words(known[id].form) }] : []));
  // Each known word, in both scripts when they line up, else the whole box as one piece.
  const pieces = before.flatMap(({ user, form }) =>
    user.length === form.length ? user.map((word, i) => ({ user: word, form: form[i] })) : [{ user: user.join(" "), form: form.join(" ") }],
  );
  const result: Names = {};
  let from = 0;
  let moved = false;
  for (const id of order) {
    if (!answers[id]) continue;
    const wanted = skeleton(answers[id].user);
    let to = from + 1;
    while (to <= pieces.length && skeleton(pieces.slice(from, to).map((p) => p.user).join(" ")) !== wanted) to += 1;
    if (!wanted || to > pieces.length) return null;
    const taken = pieces.slice(from, to);
    result[id] = { user: taken.map((p) => p.user).join(" "), form: taken.map((p) => p.form).join(" ") };
    moved ||= result[id].user !== known[id]?.user;
    from = to;
  }
  return moved && from === pieces.length ? result : null;
}

/** A spelling the applicant asked for, and the ways the reply may have written that word. */
interface Spelling {
  word: string;
  replaces: string[];
}

const distance = (a: string, b: string) => [...a].filter((char, i) => char !== b[i]).length;

/** The word with the stretch most like the letters replaced by them: "Muhammad" + "med" gives "Muhammed". */
function splice(word: string, letters: string): string {
  let at = 0;
  for (let i = 1; i + letters.length <= word.length; i += 1) {
    if (distance(letters, word.slice(i, i + letters.length).toLowerCase()) <= distance(letters, word.slice(at, at + letters.length).toLowerCase())) at = i;
  }
  return word.slice(0, at) + letters + word.slice(at + letters.length);
}

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * Reads the letters spelled out in a reply. A few letters after a much longer name, as in
 * "Muhammad, M-E-D", spell part of that name; otherwise they are the whole name.
 */
function spellings(said: string, known: string[], heard: string[]): Spelling[] {
  return [...said.matchAll(LETTER_RUN)].map((run) => {
    const letters = run[0].replace(/[^\p{L}\p{M}]/gu, "").toLowerCase();
    const before = words(said.slice(0, run.index).replace(/[^\p{L}\p{M}\s]/gu, " "));
    const names = new Set([...known, ...heard].map(soundKey));
    const target = before.findLast((word) => names.has(soundKey(word))) ?? before.at(-1);
    if (!target || letters.length > target.length * 0.6) return { word: capitalised(letters), replaces: [letters] };
    // A known spelling that has these letters is the one meant.
    const onForm = known.find((word) => soundKey(word) === soundKey(target) && word.toLowerCase().includes(letters));
    return { word: onForm ?? splice(target, letters), replaces: [target, letters] };
  });
}

/** Writes each word that was spelled out the way it was spelled. */
function applySpellings(text: string, asked: Spelling[]): string {
  return words(text)
    .map((word) => asked.find((spelling) => spelling.replaces.some((other) => soundKey(other) === soundKey(word)))?.word ?? word)
    .join(" ");
}

const mapNames = (names: Names, change: (text: string) => string): Names =>
  Object.fromEntries(Object.entries(names).map(([id, { user, form }]) => [id, { user: change(user), form: change(form) }]));

/** The names from a spoken reply, spelled the way they should be written. `order` is the order of the boxes. */
export function keepNames(order: string[], answers: Names, known: Names, said: string): Names {
  const each = (names: Names) => Object.values(names).flatMap((name) => words(name.user));
  const asked = spellings(said, each(known), each(answers));
  // The reader sometimes returns the letters alone ("Med") in place of the name they belong to.
  const reply = mapNames(answers, (text) =>
    words(text)
      .map((word) => asked.find((s) => s.replaces.length > 1 && word.toLowerCase() === s.replaces[1])?.replaces[0] ?? word)
      .join(" "),
  );
  const kept = redivide(order, reply, known) ?? Object.fromEntries(Object.entries(reply).map(([id, name]) => [id, keepSpelling(name, Object.values(known))]));
  return mapNames(kept, (text) => applySpellings(text, asked));
}
