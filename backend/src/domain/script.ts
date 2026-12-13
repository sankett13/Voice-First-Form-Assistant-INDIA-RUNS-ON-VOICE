/**
 * Rule-based Devanagari to Gujarati script conversion.
 *
 * Unicode lays out the two blocks in parallel, so most characters map by adding a
 * fixed offset. This changes the script only; it never translates meaning.
 */

const DEVANAGARI_START = 0x0900;
const DEVANAGARI_END = 0x097f;
const GUJARATI_OFFSET = 0x0180;

const NUKTA = "़";

/** Characters whose offset position is not the right Gujarati equivalent. */
const OVERRIDES: Record<string, string> = {
  "ऎ": "એ", // short E vowel -> E
  "ऒ": "ઓ", // short O vowel -> O
  "ॆ": "ે", // short E sign -> E sign
  "ॊ": "ો", // short O sign -> O sign
  "।": "।", // danda is shared by both scripts
  "॥": "॥", // double danda is shared by both scripts
};

export interface Transliteration {
  text: string;
  /** Characters with no safe equivalent. Left unchanged so they can be reviewed. */
  unmapped: string[];
}

export function devanagariToGujarati(input: string): Transliteration {
  // NFD splits letters such as क़ into a base letter and a nukta. The nukta is
  // then dropped, because Gujarati normally writes the base letter alone.
  const decomposed = input.normalize("NFD").replaceAll(NUKTA, "");
  const unmapped = new Set<string>();
  let text = "";

  for (const char of decomposed) {
    const code = char.codePointAt(0)!;
    if (code < DEVANAGARI_START || code > DEVANAGARI_END) {
      text += char;
      continue;
    }

    const mapped = OVERRIDES[char] ?? String.fromCodePoint(code + GUJARATI_OFFSET);
    if (char in OVERRIDES || /\p{Script=Gujarati}/u.test(mapped)) {
      text += mapped;
    } else {
      unmapped.add(char);
      text += char;
    }
  }

  return { text: text.normalize("NFC"), unmapped: [...unmapped] };
}

export function containsDevanagari(input: string): boolean {
  return /\p{Script=Devanagari}/u.test(input);
}

export function containsLatinLetters(input: string): boolean {
  return /\p{Script=Latin}/u.test(input);
}

/** Removes the sentence around a spoken name, as in "मेरा नाम ... है". */
export function extractName(utterance: string): string {
  return utterance
    .replace(/[।.,!?]/g, " ")
    .trim()
    .replace(/^(?:जी\s+)?(?:मेरा\s+(?:पूरा\s+)?नाम)\s+/u, "")
    .replace(/\s+(?:है|हैं)$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

const GUJARATI_START = 0x0a80;
const GUJARATI_END = 0x0aff;

/** Rule-based Gujarati to Devanagari script conversion, the reverse of the offset above. */
export function gujaratiToDevanagari(input: string): Transliteration {
  const unmapped = new Set<string>();
  let text = "";
  for (const char of input.normalize("NFC")) {
    const code = char.codePointAt(0)!;
    if (code < GUJARATI_START || code > GUJARATI_END) {
      text += char;
      continue;
    }
    const mapped = String.fromCodePoint(code - GUJARATI_OFFSET);
    if (/\p{Script=Devanagari}|\p{Nd}/u.test(mapped)) {
      text += mapped;
    } else {
      unmapped.add(char);
      text += char;
    }
  }
  return { text: text.normalize("NFC"), unmapped: [...unmapped] };
}
