import { describe, expect, it } from "vitest";
import { checkDate, checkReading, isIndianMobile, isPin, isValidAadhaar, toAsciiDigits, type FieldReading } from "../src/domain/answers";
import type { FieldDefinition } from "../src/domain/form-schema";

// Verhoeff check digit, to build valid Aadhaar numbers without hard-coding any real one.
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1], [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1], [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
const INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];
export function aadhaarFrom(eleven: string): string {
  let c = 0;
  [...eleven].reverse().forEach((char, i) => {
    c = D[c][P[(i + 1) % 8][Number(char)]];
  });
  return eleven + INV[c];
}

const field = (type: FieldDefinition["type"], extra: Partial<FieldDefinition> = {}): FieldDefinition => ({
  id: "f",
  htmlId: "f-f",
  type,
  label: "Label",
  question: "Question?",
  expectedAnswer: "x",
  extraction: { instructions: "x", examples: [], edgeCases: [] },
  convert: "none",
  required: true,
  sensitive: false,
  mask: false,
  ...extra,
});

const reading = (partial: Partial<FieldReading>): FieldReading => ({
  fieldId: "f",
  value: null,
  formValue: null,
  optionId: null,
  number: null,
  digits: null,
  ...partial,
});

describe("Aadhaar", () => {
  it("accepts a number with a correct check digit", () => {
    expect(isValidAadhaar(aadhaarFrom("48219037551"))).toBe(true);
  });
  it("rejects a mis-heard digit", () => {
    const good = aadhaarFrom("48219037551");
    const wrong = good.slice(0, 5) + String((Number(good[5]) + 1) % 10) + good.slice(6);
    expect(isValidAadhaar(wrong)).toBe(false);
  });
  it("rejects numbers starting with 0 or 1 and wrong lengths", () => {
    expect(isValidAadhaar(aadhaarFrom("18219037551"))).toBe(false);
    expect(isValidAadhaar("12345")).toBe(false);
  });
});

describe("mobile and PIN", () => {
  it("checks mobile numbers", () => {
    expect(isIndianMobile("9876543210")).toBe(true);
    expect(isIndianMobile("5876543210")).toBe(false);
    expect(isIndianMobile("987654321")).toBe(false);
  });
  it("checks PIN codes", () => {
    expect(isPin("380009")).toBe(true);
    expect(isPin("080009")).toBe(false);
  });
});

describe("checkDate", () => {
  const today = new Date("2026-12-10T00:00:00Z");
  it("accepts and zero-pads real past dates", () => {
    expect(checkDate("5/8/1985", today)).toBe("05/08/1985");
    expect(checkDate("१५/०८/१९८५", today)).toBe("15/08/1985");
  });
  it.each(["31/02/1990", "15/08/2030", "15/08/1850", "tomorrow", "1985"])("rejects %s", (value) => {
    expect(checkDate(value, today)).toBeNull();
  });
});

describe("toAsciiDigits", () => {
  it("converts Hindi and Gujarati numerals", () => {
    expect(toAsciiDigits("९८७६ ૫૪૩")).toBe("9876 543");
  });
});

describe("checkReading", () => {
  it("rejects a missing reading and an empty name", () => {
    expect(checkReading(field("person_name"), field("person_name"), undefined)).toEqual({ ok: false, reason: "missing" });
    expect(checkReading(field("person_name"), field("person_name"), reading({ value: " " }))).toEqual({ ok: false, reason: "missing" });
  });

  it("keeps the applicant's wording and the form's wording apart for names", () => {
    expect(checkReading(field("person_name"), field("person_name"), reading({ value: "રમેશ  કુમાર", formValue: "रमेश कुमार" }))).toEqual({
      ok: true,
      user: "રમેશ કુમાર",
      form: "रमेश कुमार",
    });
  });

  it("rejects text with no letters", () => {
    expect(checkReading(field("text"), field("text"), reading({ value: "123", formValue: "123" }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("maps a choice to each language's label", () => {
    const options = (a: string, b: string) => [{ id: "m", label: a }, { id: "f", label: b }];
    const user = field("choice", { options: options("पुरुष", "महिला") });
    const form = field("choice", { options: options("Male", "Female") });
    expect(checkReading(user, form, reading({ optionId: "f" }))).toEqual({ ok: true, user: "महिला", form: "Female" });
    expect(checkReading(user, form, reading({ optionId: "zzz" }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("formats amounts the Indian way and rejects nonsense", () => {
    expect(checkReading(field("amount"), field("amount"), reading({ number: 120000 }))).toEqual({ ok: true, user: "1,20,000", form: "1,20,000" });
    expect(checkReading(field("amount"), field("amount"), reading({ number: -5 }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("strips +91 and Indic numerals from a mobile number", () => {
    expect(checkReading(field("mobile"), field("mobile"), reading({ digits: "+91 ९८७६५४३२१०" }))).toEqual({ ok: true, user: "9876543210", form: "9876543210" });
    expect(checkReading(field("mobile"), field("mobile"), reading({ digits: "98765" }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("checks the Aadhaar check digit", () => {
    const good = aadhaarFrom("48219037551");
    expect(checkReading(field("aadhaar"), field("aadhaar"), reading({ digits: good })).ok).toBe(true);
    expect(checkReading(field("aadhaar"), field("aadhaar"), reading({ digits: "482190375510" })).ok).toBe(false);
  });
});
