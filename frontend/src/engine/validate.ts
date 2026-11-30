/**
 * Checks what the language model returned, so a wrong or invented answer never reaches
 * the form. The model only reads the answer; these rules decide whether it is usable.
 */
import type { Lang } from "@/i18n/languages";
import type { FieldDefinition } from "./form-schema";

/** What the model is asked to return. Every key is always present. */
export interface Extraction {
  found: boolean;
  /** Text answers, written in the user's language. */
  user_value: string | null;
  /** Text answers, written in the form's language. */
  form_value: string | null;
  option_id: string | null;
  /** Amounts, as a plain number. */
  number: number | null;
  /** Mobile numbers, as plain digits. */
  digits: string | null;
}

export type Checked = { ok: true; formValue: string; userValue: string } | { ok: false };

const MAX_TEXT_LENGTH = 80;
const bad: Checked = { ok: false };

/** Hindi (०-९) and Gujarati (૦-૯) numerals to 0-9. */
export function toAsciiDigits(input: string): string {
  return input
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/[૦-૯]/g, (digit) => String(digit.charCodeAt(0) - 0x0ae6));
}

/** 150000 -> "1,50,000" */
export function formatIndianNumber(value: number): string {
  const digits = String(Math.trunc(value));
  if (digits.length <= 3) return digits;
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${rest},${digits.slice(-3)}`;
}

export function checkExtraction(
  field: FieldDefinition,
  extraction: Extraction,
  userLanguage: Lang,
  formLanguage: Lang,
): Checked {
  if (!extraction.found) return bad;

  switch (field.type) {
    case "text": {
      const userValue = extraction.user_value?.trim() ?? "";
      const formValue = extraction.form_value?.trim() ?? "";
      if (!userValue || !formValue) return bad;
      if (userValue.length > MAX_TEXT_LENGTH || formValue.length > MAX_TEXT_LENGTH) return bad;
      return { ok: true, formValue, userValue };
    }

    case "choice": {
      const option = field.options.find((item) => item.id === extraction.option_id);
      if (!option) return bad;
      return { ok: true, formValue: option.label[formLanguage], userValue: option.label[userLanguage] };
    }

    case "amount": {
      const amount = extraction.number;
      if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > 1e10) return bad;
      const text = `₹${formatIndianNumber(amount)}`;
      return { ok: true, formValue: text, userValue: text };
    }

    case "mobile": {
      const digits = toAsciiDigits(extraction.digits ?? "").replace(/\D/g, "");
      if (!/^[6-9]\d{9}$/.test(digits)) return bad;
      return { ok: true, formValue: digits, userValue: digits };
    }
  }
}
