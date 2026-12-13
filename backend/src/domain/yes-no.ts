import { toWords } from "../lib/words";

const set = (list: string) => new Set(toWords(list));

const AGREE = set("हां हाँ हा हान yes yeah haan han હા હાં હાજી हो होय হ্যাঁ হ্যা হাঁ হা ಹೌದು ಹೌದ ಹ");
const APPROVE = set("सही ठीक बिल्कुल बिलकुल ओके okay ok correct right sure સાચું સાચુ ઠીક બરાબર ઓકે बरोबर योग्य बरं ঠিক সঠিক ಸರಿ ಸರಿಯಾಗಿದೆ ಸರಿಯಾಗಿ");
const REFUSE = set("नहीं नही ना न no nope nahi નહીં નહિ ના ન नाही नको না নয় ಇಲ್ಲ ಅಲ್ಲ ಬೇಡ");
const WRONG = set("गलत ग़लत wrong ખોટું ખોટુ चूक चुकीचे चुकीचं ভুল ತಪ್ಪು");
const FILLERS = set("जी है हैं यह ये वह बात जवाब एकदम it is that thats છે જી આ आहे हे আছে হয় এটা ಇದೆ ಇದು");

/**
 * Strict on purpose: confirming writes to the form, so any unknown word or mixed message
 * ("हाँ नहीं") returns null. The caller may then ask the language model, or ask again.
 */
export function parseYesNo(input: string): "yes" | "no" | null {
  const words = toWords(input);
  const known = [AGREE, APPROVE, REFUSE, WRONG, FILLERS];
  if (words.length === 0 || !words.every((word) => known.some((group) => group.has(word)))) return null;

  const has = (group: Set<string>) => words.some((word) => group.has(word));
  const negative = has(REFUSE) || has(WRONG);
  if (negative) return has(AGREE) ? null : "no"; // "सही नहीं" means no
  return has(AGREE) || has(APPROVE) ? "yes" : null;
}
