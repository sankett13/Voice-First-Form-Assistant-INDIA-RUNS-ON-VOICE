import type { FieldReading } from "../../domain/answers";
import type { FieldDefinition } from "../../domain/form-schema";
import type { Lang } from "../../domain/languages";
import { devanagariToGujarati, extractName, gujaratiToDevanagari } from "../../domain/script";
import { parseAmount, parseDigits } from "../../domain/spoken-numbers";
import { bestMatch } from "../../lib/words";
import type { AnswerInterpreter, InterpretInput, TurnInterpretation, YesNo } from "./types";

const empty = (fieldId: string): FieldReading => ({ fieldId, value: null, formValue: null, optionId: null, number: null, digits: null });

/** Changes script only between Hindi and Gujarati. Other text (English letters) stays as typed. */
function inScriptOf(text: string, lang: Lang): string {
  if (lang === "gu") return devanagariToGujarati(text).text;
  if (lang === "hi") return gujaratiToDevanagari(text).text;
  return text;
}

function readField(field: FieldDefinition, answer: string, userLang: Lang, formLang: Lang): FieldReading | null {
  const reading = empty(field.id);
  switch (field.type) {
    case "person_name":
    case "text":
    case "address":
    case "free_text": {
      const source = field.type === "person_name" ? extractName(answer) : answer;
      const text = source.replace(/\s+/g, " ").replace(/[\s।.]+$/u, "").trim();
      if (!/\p{L}/u.test(text)) return null;
      return { ...reading, value: inScriptOf(text, userLang), formValue: inScriptOf(text, formLang) };
    }
    case "choice": {
      const option = bestMatch(answer, field.options ?? [], (item) => [item.label, item.id]);
      return option ? { ...reading, optionId: option.id } : null;
    }
    case "amount": {
      const number = parseAmount(answer);
      return number === null ? null : { ...reading, number };
    }
    case "date": {
      const match = /(\d{1,2})\s*[/\-.\s]\s*(\d{1,2})\s*[/\-.\s]\s*(\d{4})/.exec(answer);
      return match ? { ...reading, value: `${match[1]}/${match[2]}/${match[3]}` } : null;
    }
    case "mobile":
    case "aadhaar":
    case "pin": {
      const compact = answer.replace(/[\s\-()]/g, "");
      const digits = /^\+?\d+$/.test(compact) ? compact.replace(/^\+/, "") : parseDigits(answer);
      return digits ? { ...reading, digits } : null;
    }
  }
}

/** A whole name said for separate first, middle and last name boxes, or null for other questions. */
function nameParts(fields: FieldDefinition[], answer: string): Record<string, string> | null {
  if (!fields.some((field) => field.id === "first_name")) return null;
  const words = extractName(answer).split(/\s+/).filter(Boolean);
  return { first_name: words[0] ?? "", middle_name: words.slice(1, -1).join(" "), last_name: words.length > 1 ? words[words.length - 1] : "" };
}

/** Plain rules, used when no language-model key is set. Same checks and confirmation as the model path. */
export class RuleInterpreter implements AnswerInterpreter {
  readonly smart = false;

  async interpret({ transcript, userLang, formLang, fields }: InterpretInput): Promise<TurnInterpretation> {
    const parts = nameParts(fields, transcript);
    const readings = fields
      .map((field) => (parts ? (parts[field.id] ? readField(field, parts[field.id], userLang, formLang) : null) : readField(field, transcript, userLang, formLang)))
      .filter((r): r is FieldReading => r !== null);
    return { intent: readings.length ? "answer" : "unclear", readings, confidence: readings.length ? 0.5 : 0, clarification: null };
  }

  async classifyYesNo(): Promise<YesNo> {
    return "unclear";
  }
}
