/**
 * Reads a typed answer with plain rules, for when no speech or language service is set up.
 * The result goes through the same checks and confirmation as a spoken answer.
 */
import type { Lang } from "@/i18n/languages";
import type { FieldDefinition } from "./form-schema";
import { parseAmount, parseDigits } from "./hindi-numbers";
import { bestMatch } from "./phrases";
import { devanagariToGujarati } from "./transliterate";
import { toAsciiDigits, type Extraction } from "./validate";

const nothing: Extraction = {
  found: false,
  user_value: null,
  form_value: null,
  option_id: null,
  number: null,
  digits: null,
};

/** Gujarati letters sit a fixed distance from their Devanagari equivalents. */
function gujaratiToDevanagari(input: string): string {
  return input.replace(/[ઁ-૯]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x0180));
}

/**
 * Changes script only between Hindi and Gujarati. Anything else, such as English
 * letters, stays exactly as typed, because rules cannot convert it reliably.
 */
function inScriptOf(text: string, lang: Lang): string {
  if (lang === "gu") return devanagariToGujarati(text).text;
  if (lang === "hi") return gujaratiToDevanagari(text);
  return text;
}

function readMobile(answer: string): string | null {
  const compact = toAsciiDigits(answer).replace(/[\s\-()]/g, "").replace(/^\+91/, "");
  return /^\d+$/.test(compact) ? compact : parseDigits(answer);
}

export function extractTyped(
  field: FieldDefinition,
  answer: string,
  userLanguage: Lang,
  formLanguage: Lang,
): Extraction {
  switch (field.type) {
    case "text": {
      const text = answer.replace(/\s+/g, " ").replace(/[\s।.]+$/u, "").trim();
      if (!/\p{L}/u.test(text)) return nothing;
      return {
        ...nothing,
        found: true,
        user_value: inScriptOf(text, userLanguage),
        form_value: inScriptOf(text, formLanguage),
      };
    }

    case "choice": {
      const option = bestMatch(answer, field.options, (item) => Object.values(item.label));
      return option ? { ...nothing, found: true, option_id: option.id } : nothing;
    }

    case "amount": {
      const number = parseAmount(toAsciiDigits(answer));
      return number === null ? nothing : { ...nothing, found: true, number };
    }

    case "mobile": {
      const digits = readMobile(answer);
      return digits === null ? nothing : { ...nothing, found: true, digits };
    }
  }
}
