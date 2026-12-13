import { bestMatch, toWords } from "../lib/words";
import { LANGUAGE_INFO, LANGUAGES, type Lang } from "./languages";

const LATIN = /^[a-z]+$/;

/** True if the word names the language, exactly or (in Indian scripts) with an ending on it. */
const names = (word: string, lang: Lang) =>
  LANGUAGE_INFO[lang].aliases.flatMap(toWords).some((alias) => word === alias || (!LATIN.test(alias) && word.startsWith(alias)));

/** Hands-free language choice: the one language that was named, or null if none or several. */
export function parseLanguageName(input: string): Lang | null {
  const words = toWords(input);
  const named = LANGUAGES.filter((lang) => words.some((word) => names(word, lang)));
  return named.length === 1 ? named[0] : null;
}

const ORDINALS = [
  ["first", "1st", "1", "पहला", "पहली", "पहले", "एक", "પહેલું", "પહેલો", "પહેલી", "એક", "पहिला", "पहिली", "প্রথম", "প্রথমটি", "ಮೊದಲ", "ಮೊದಲನೇ", "ಒಂದು"],
  ["second", "2nd", "2", "दूसरा", "दूसरी", "दूसरे", "दो", "બીજું", "બીજો", "બીજી", "બે", "दुसरा", "दुसरी", "दोन", "দ্বিতীয়", "দ্বিতীয়টি", "দুই", "ಎರಡನೇ", "ಎರಡು"],
  ["third", "3rd", "3", "तीसरा", "तीसरी", "तीसरे", "तीन", "ત્રીજું", "ત્રીજો", "ત્રીજી", "ત્રણ", "तिसरा", "तिसरी", "তৃতীয়", "তৃতীয়টি", "তিন", "ಮೂರನೇ", "ಮೂರು"],
  ["fourth", "4th", "4", "चौथा", "चौथी", "चार", "ચોથું", "ચોથો", "ચાર", "চতুর্থ", "চার", "ನಾಲ್ಕನೇ", "ನಾಲ್ಕು"],
  ["fifth", "5th", "5", "पांचवां", "पांचवा", "पांच", "પાંચમું", "પાંચ", "पाचवा", "पाचवी", "पाच", "পঞ্চম", "পাঁচ", "ಐದನೇ", "ಐದು"],
  ["sixth", "6th", "6", "छठा", "छठी", "छह", "छः", "છઠ્ઠું", "છ", "सहावा", "सहावी", "सहा", "ষষ্ঠ", "ছয়", "ಆರನೇ", "ಆರು"],
];

export interface Choosable {
  id: string;
  keywords: string[];
}

/** Returns the id of the one form that was meant (by name or place in the list), or null. */
export function parseFormChoice(input: string, forms: Choosable[]): string | null {
  const named = bestMatch(input, forms, (form) => form.keywords);
  if (named) return named.id;
  const indexes = forms.map((_, index) => index);
  const place = bestMatch(input, indexes, (index) => ORDINALS[index] ?? []);
  return place === null ? null : forms[place].id;
}
