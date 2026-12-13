/** Word-level matching for Indic text. Regex word boundaries do not work on Devanagari. */

/** Makes spelling variants such as ज़िला/जिला and गाँव/गांव compare equal. */
export function toWords(input: string): string[] {
  return input
    .normalize("NFD")
    .replaceAll("़", "") // Devanagari nukta
    .replaceAll("઼", "") // Gujarati nukta
    .replaceAll("ँ", "ं") // chandrabindu -> anusvara
    .replaceAll("ઁ", "ં") // Gujarati chandrabindu -> anusvara
    .toLowerCase()
    .split(/[\s।.,!?\-–()'"]+/)
    .filter(Boolean);
}

/** True if the phrase appears as a run of whole words. */
export function containsPhrase(words: string[], phrase: string): boolean {
  const wanted = toWords(phrase);
  return words.some((_, start) => wanted.every((word, i) => words[start + i] === word));
}

/**
 * Returns the one item whose alias was said. A longer alias beats a shorter one, so
 * "पिता का नाम" wins over "नाम". A tie means the answer is ambiguous, and returns null.
 */
export function bestMatch<T>(input: string, items: T[], aliases: (item: T) => string[]): T | null {
  const words = toWords(input);
  const scored = items
    .map((item) => ({
      item,
      length: Math.max(
        0,
        ...aliases(item)
          .filter((alias) => containsPhrase(words, alias))
          .map((alias) => toWords(alias).length),
      ),
    }))
    .filter((entry) => entry.length > 0)
    .sort((a, b) => b.length - a.length);

  if (scored.length === 0 || scored[0].length === scored[1]?.length) return null;
  return scored[0].item;
}
