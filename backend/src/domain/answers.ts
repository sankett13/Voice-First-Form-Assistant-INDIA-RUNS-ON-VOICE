/**
 * Checks what the language model returned, so a wrong or invented value never reaches the
 * form. The model only reads the answer; these rules decide whether it is usable.
 */
import type { FieldDefinition } from "./form-schema";
import { formatIndianNumber, parseDigits } from "./spoken-numbers";

/** What the model returns for one field. Keys that do not apply are null. */
export interface FieldReading {
  fieldId: string;
  /** Text and dates: the value in the applicant's language. */
  value: string | null;
  /** Text: the same value in the form's language. */
  formValue: string | null;
  optionId: string | null;
  /** Amounts: rupees as a plain number. */
  number: number | null;
  /** Mobile, Aadhaar, PIN: digits only. */
  digits: string | null;
}

export type Checked = { ok: true; user: string; form: string } | { ok: false; reason: "missing" | "invalid" };

const MAX_TEXT_LENGTH = 160;
const missing: Checked = { ok: false, reason: "missing" };
const invalid: Checked = { ok: false, reason: "invalid" };

/** Devanagari (Hindi, Marathi), Gujarati, Bengali and Kannada numerals to 0-9. */
export function toAsciiDigits(input: string): string {
  return input
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/[૦-૯]/g, (digit) => String(digit.charCodeAt(0) - 0x0ae6))
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/[೦-೯]/g, (digit) => String(digit.charCodeAt(0) - 0x0ce6));
}

const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/** Aadhaar numbers carry a Verhoeff check digit, which catches most mis-heard digits. */
export function isValidAadhaar(digits: string): boolean {
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  let c = 0;
  [...digits].reverse().forEach((char, i) => {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][Number(char)]];
  });
  return c === 0;
}

/**
 * The digits in a reply that is only a number (figures or digit words), else null. Reading these
 * in code means the model cannot drop or change one.
 */
export function digitsSaid(text: string): string | null {
  const ascii = toAsciiDigits(text);
  const compact = ascii.replace(/[\s\-().,।]/g, "");
  return /^\d+$/.test(compact) ? compact : parseDigits(ascii);
}

export const isIndianMobile = (digits: string) => /^[6-9]\d{9}$/.test(digits);
export const isPin = (digits: string) => /^[1-9]\d{5}$/.test(digits);

/** DD/MM/YYYY that is a real date, not in the future, and not absurdly old. */
export function checkDate(value: string, today = new Date()): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(toAsciiDigits(value).trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  if (date.getTime() > today.getTime()) return null;
  if (year < today.getUTCFullYear() - 120) return null;
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

function checkText(reading: FieldReading): Checked {
  const user = reading.value?.replace(/\s+/g, " ").trim() ?? "";
  const form = (reading.formValue ?? reading.value)?.replace(/\s+/g, " ").trim() ?? "";
  if (!user || !form) return missing;
  if (!/\p{L}/u.test(user) || !/\p{L}/u.test(form)) return invalid;
  if (user.length > MAX_TEXT_LENGTH || form.length > MAX_TEXT_LENGTH) return invalid;
  return { ok: true, user, form };
}

/**
 * Turns a reading into the two values stored: the applicant's wording and the form's.
 * `userField` and `formField` are the same field from the applicant-language and the
 * form-language variants (they differ only in text such as choice labels).
 */
export function checkReading(userField: FieldDefinition, formField: FieldDefinition, reading: FieldReading | undefined): Checked {
  if (!reading) return missing;

  switch (userField.type) {
    case "person_name":
    case "text":
    case "address":
    case "free_text":
      return checkText(reading);

    case "date": {
      if (!reading.value) return missing;
      const date = checkDate(reading.value);
      return date ? { ok: true, user: date, form: date } : invalid;
    }

    case "choice": {
      if (!reading.optionId) return missing;
      const user = userField.options?.find((option) => option.id === reading.optionId);
      const form = formField.options?.find((option) => option.id === reading.optionId);
      return user && form ? { ok: true, user: user.label, form: form.label } : invalid;
    }

    case "amount": {
      const amount = reading.number;
      if (amount === null || amount === undefined) return missing;
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1e10) return invalid;
      const text = formatIndianNumber(amount);
      return { ok: true, user: text, form: text };
    }

    case "mobile":
    case "aadhaar":
    case "pin": {
      if (!reading.digits) return missing;
      const digits = toAsciiDigits(reading.digits).replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
      const ok =
        userField.type === "mobile" ? isIndianMobile(digits) : userField.type === "aadhaar" ? isValidAadhaar(digits) : isPin(digits);
      return ok ? { ok: true, user: digits, form: digits } : invalid;
    }
  }
}
