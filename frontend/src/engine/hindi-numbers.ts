/**
 * Parses spoken Hindi amounts and digit sequences.
 *
 * Both parsers are strict: any word they do not understand makes them return
 * null, so the caller asks again instead of guessing a value.
 */

// Index in this list is the value of the word (0 to 99).
const ZERO_TO_NINETY_NINE = `
शून्य एक दो तीन चार पांच छह सात आठ नौ
दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस
बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस
तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस
चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास
पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ
साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर
सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी
अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी
नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे
`;

/** Makes spelling variants such as हज़ार/हजार and पाँच/पांच compare equal. */
function normalizeWord(word: string): string {
  return word.normalize("NFD").replaceAll("़", "").replaceAll("ँ", "ं").toLowerCase();
}

function wordMap<T>(entries: [string, T][]): Map<string, T> {
  return new Map(entries.map(([word, value]) => [normalizeWord(word), value]));
}

const NUMBER_WORDS = wordMap<number>([
  ...ZERO_TO_NINETY_NINE.trim()
    .split(/\s+/)
    .map((word, value): [string, number] => [word, value]),
  // Common alternative spellings
  ["ज़ीरो", 0],
  ["जीरो", 0],
  ["छः", 6],
  ["छे", 6],
  ["पन्द्रह", 15],
  // English digits, which speakers often mix in
  ["zero", 0],
  ["one", 1],
  ["two", 2],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["seven", 7],
  ["eight", 8],
  ["nine", 9],
]);

const SCALES = wordMap<number>([
  ["हज़ार", 1_000],
  ["thousand", 1_000],
  ["लाख", 100_000],
  ["lakh", 100_000],
  ["lac", 100_000],
  ["करोड़", 10_000_000],
  ["crore", 10_000_000],
]);

const HUNDRED = wordMap<true>([
  ["सौ", true],
  ["hundred", true],
]);

/** Words that are a complete fraction on their own. */
const FRACTIONS = wordMap<number>([
  ["डेढ़", 1.5],
  ["ढाई", 2.5],
]);

/** Words that adjust the number after them: साढ़े तीन = 3.5. */
const MODIFIERS = wordMap<number>([
  ["सवा", 0.25],
  ["साढ़े", 0.5],
  ["पौने", -0.25],
]);

function tokenize(input: string): string[] {
  return input
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d)/g, "$1") // 1,50,000 -> 150000
    .replace(/₹|\/-/g, " ") // "250000/-" is a common way to write rupees
    .replace(/(\d)(?=[^\d\s.,])/g, "$1 ") // 2.5लाख -> 2.5 लाख
    .replace(/[।,!?\-–()]/g, " ")
    .replace(/\.(?!\d)/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(normalizeWord);
}

const AMOUNT_FILLERS = new Set(
  ["रुपये", "रुपए", "रूपये", "रूपए", "रुपया", "रु", "rs", "rupees", "सालाना", "वार्षिक", "मेरी", "आय", "आमदनी", "है", "जी"].map(
    normalizeWord,
  ),
);

/** Returns the amount in rupees, or null if any part is unclear. */
export function parseAmount(input: string): number | null {
  const tokens = tokenize(input).filter((token) => !AMOUNT_FILLERS.has(token));
  if (tokens.length === 0) return null;

  let total = 0;
  let hundreds = 0;
  let pending: number | null = null;
  let modifier: number | null = null;
  let lastScale = Infinity;

  for (const token of tokens) {
    const literal = /^\d+(\.\d+)?$/.test(token) ? Number(token) : undefined;
    const value = literal ?? NUMBER_WORDS.get(token) ?? FRACTIONS.get(token);
    const scale = SCALES.get(token);
    const adjust = MODIFIERS.get(token);

    if (value !== undefined) {
      // Two numbers in a row ("दो तीन लाख") could mean several things.
      if (pending !== null) return null;
      pending = value + (modifier ?? 0);
      modifier = null;
    } else if (adjust !== undefined) {
      if (pending !== null || modifier !== null) return null;
      modifier = adjust;
    } else if (HUNDRED.has(token) || scale !== undefined) {
      // A modifier with no number applies to one: "सवा लाख" = 1.25 lakh.
      if (modifier !== null) {
        pending = 1 + modifier;
        modifier = null;
      }
      if (scale === undefined) {
        if (hundreds !== 0) return null;
        hundreds = (pending ?? 1) * 100;
      } else {
        // Units must get smaller: crore, then lakh, then thousand.
        if (scale >= lastScale) return null;
        const coefficient = hundreds + (pending ?? 0);
        total += (coefficient || 1) * scale;
        hundreds = 0;
        lastScale = scale;
      }
      pending = null;
    } else {
      return null;
    }
  }

  if (modifier !== null) return null;
  const amount = total + hundreds + (pending ?? 0);
  return Number.isInteger(amount) ? amount : null;
}

export function formatIndianNumber(value: number): string {
  return value.toLocaleString("en-IN");
}

const DIGIT_FILLERS = new Set(
  ["मेरा", "मेरी", "मोबाइल", "फ़ोन", "फोन", "नंबर", "नम्बर", "है", "जी"].map(normalizeWord),
);

const REPEATERS = wordMap<number>([
  ["डबल", 2],
  ["double", 2],
  ["ट्रिपल", 3],
  ["triple", 3],
]);

/** Turns spoken digits, pairs and "double"/"triple" into a string of digits. */
export function parseDigits(input: string): string | null {
  const tokens = tokenize(input).filter((token) => !DIGIT_FILLERS.has(token));
  let digits = "";
  let repeat = 1;

  for (const token of tokens) {
    const times = REPEATERS.get(token);
    if (times !== undefined) {
      if (repeat !== 1) return null;
      repeat = times;
      continue;
    }

    const word = NUMBER_WORDS.get(token);
    const chunk = /^\d+$/.test(token) ? token : word !== undefined ? String(word) : null;
    if (chunk === null) return null;

    if (repeat === 1) {
      digits += chunk;
    } else {
      // "double" must be followed by a single digit, possibly attached to more.
      if (word !== undefined && chunk.length !== 1) return null;
      digits += chunk[0].repeat(repeat) + chunk.slice(1);
      repeat = 1;
    }
  }

  return repeat === 1 && digits.length > 0 ? digits : null;
}

export function isIndianMobileNumber(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

const HINDI_DIGIT_NAMES = ZERO_TO_NINETY_NINE.trim().split(/\s+/).slice(0, 10);

/** Spells digits one at a time for read-back: "98" -> "नौ, आठ". */
export function digitsToHindiSpeech(digits: string): string {
  return [...digits].map((digit) => HINDI_DIGIT_NAMES[Number(digit)]).join(", ");
}

/** A mobile number is collected as two short groups, which are easier to check. */
export const MOBILE_GROUP_SIZE = 5;

export type DigitGroup =
  | { ok: true; digits: string }
  | { ok: false; heard: string | null; reason: "unclear" | "wrong-length" | "wrong-start" };

/** Accepts a group only if it has exactly the expected digits. Never pads or trims. */
export function checkMobileGroup(input: string, groupIndex: 0 | 1): DigitGroup {
  const digits = parseDigits(input);
  if (digits === null) return { ok: false, heard: null, reason: "unclear" };
  if (digits.length !== MOBILE_GROUP_SIZE) {
    return { ok: false, heard: digits, reason: "wrong-length" };
  }
  if (groupIndex === 0 && !/^[6-9]/.test(digits)) {
    return { ok: false, heard: digits, reason: "wrong-start" };
  }
  return { ok: true, digits };
}
