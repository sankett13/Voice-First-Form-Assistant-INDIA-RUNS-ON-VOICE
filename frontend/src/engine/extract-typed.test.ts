import { describe, expect, it } from "vitest";
import { FORMS } from "@/forms";
import type { Lang } from "@/i18n/languages";
import { extractTyped } from "./extract-typed";
import type { FieldDefinition } from "./form-schema";
import { checkExtraction } from "./validate";

function field(id: string): FieldDefinition {
  const found = FORMS.flatMap((form) => form.fields).find((item) => item.id === id);
  if (!found) throw new Error(`No field ${id}`);
  return found;
}

function typed(id: string, answer: string, user: Lang, form: Lang) {
  return checkExtraction(field(id), extractTyped(field(id), answer, user, form), user, form);
}

describe("typed answers without any online service", () => {
  it("writes a Hindi name in Gujarati for a Gujarati form", () => {
    expect(typed("applicant_name", " रमेश  कुमार। ", "hi", "gu")).toEqual({
      ok: true,
      userValue: "रमेश कुमार",
      formValue: "રમેશ કુમાર",
    });
  });

  it("writes a Gujarati name in Hindi for a Hindi form", () => {
    expect(typed("applicant_name", "રમેશ કુમાર", "gu", "hi")).toMatchObject({ formValue: "रमेश कुमार" });
  });

  it("keeps English letters exactly as typed", () => {
    expect(typed("applicant_name", "Ramesh Kumar", "en", "gu")).toMatchObject({ formValue: "Ramesh Kumar" });
  });

  it("rejects a text answer with no letters", () => {
    expect(typed("applicant_name", "12345", "en", "en").ok).toBe(false);
  });

  it("matches a choice typed in any of the three languages", () => {
    for (const answer of ["Surat", "सूरत", "સુરત"]) {
      expect(typed("district", answer, "en", "hi")).toMatchObject({ ok: true, formValue: "सूरत" });
    }
    expect(typed("district", "Mumbai", "en", "hi").ok).toBe(false);
    expect(typed("district", "Surat or Rajkot", "en", "hi").ok).toBe(false);
  });

  it("reads amounts in digits and Hindi words", () => {
    for (const answer of ["150000", "1,50,000", "₹1,50,000", "डेढ़ लाख", "૧૫૦૦૦૦"]) {
      expect(typed("annual_income", answer, "hi", "gu")).toMatchObject({ ok: true, formValue: "₹1,50,000" });
    }
    expect(typed("annual_income", "about a lot", "en", "en").ok).toBe(false);
  });

  it("accepts only a valid mobile number", () => {
    for (const answer of ["9876543210", "98765 43210", "+91 98765-43210", "९८७६५४३२१०", "૯૮૭૬૫૪૩૨૧૦"]) {
      expect(typed("mobile", answer, "hi", "gu")).toMatchObject({ ok: true, formValue: "9876543210" });
    }
    for (const answer of ["98765", "1234567890", "call 9876543210x"]) {
      expect(typed("mobile", answer, "en", "en").ok).toBe(false);
    }
  });
});
