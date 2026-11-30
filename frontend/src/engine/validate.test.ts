import { describe, expect, it } from "vitest";
import { FORMS } from "@/forms";
import { detectLanguage } from "@/i18n/languages";
import { checkExtraction, formatIndianNumber, toAsciiDigits, type Extraction } from "./validate";

const blank: Extraction = { found: true, user_value: null, form_value: null, option_id: null, number: null, digits: null };
const field = (id: string) => {
  for (const form of FORMS) {
    const match = form.fields.find((item) => item.id === id);
    if (match) return match;
  }
  throw new Error(`no field ${id}`);
};

describe("checkExtraction", () => {
  it("accepts a name written in both languages", () => {
    const result = checkExtraction(field("applicant_name"), { ...blank, user_value: "रमेश कुमार", form_value: "રમેશ કુમાર" }, "hi", "gu");
    expect(result).toEqual({ ok: true, formValue: "રમેશ કુમાર", userValue: "रमेश कुमार" });
  });

  it("rejects when the model found nothing or returned an empty value", () => {
    expect(checkExtraction(field("applicant_name"), { ...blank, found: false }, "hi", "gu").ok).toBe(false);
    expect(checkExtraction(field("applicant_name"), { ...blank, user_value: "रमेश", form_value: " " }, "hi", "gu").ok).toBe(false);
  });

  it("takes choice labels from the form file, never from the model", () => {
    const result = checkExtraction(field("district"), { ...blank, option_id: "surat" }, "en", "hi");
    expect(result).toEqual({ ok: true, formValue: "सूरत", userValue: "Surat" });
    expect(checkExtraction(field("district"), { ...blank, option_id: "mumbai" }, "en", "hi").ok).toBe(false);
  });

  it("formats amounts and rejects zero or negative ones", () => {
    expect(checkExtraction(field("annual_income"), { ...blank, number: 150000 }, "hi", "en")).toEqual({
      ok: true,
      formValue: "₹1,50,000",
      userValue: "₹1,50,000",
    });
    expect(checkExtraction(field("annual_income"), { ...blank, number: 0 }, "hi", "en").ok).toBe(false);
    expect(checkExtraction(field("annual_income"), { ...blank, number: -5 }, "hi", "en").ok).toBe(false);
  });

  it("accepts only ten-digit mobile numbers starting 6 to 9", () => {
    expect(checkExtraction(field("mobile"), { ...blank, digits: "९८७६५४३२१०" }, "hi", "en").ok).toBe(true);
    expect(checkExtraction(field("mobile"), { ...blank, digits: "98765 43210" }, "hi", "en").ok).toBe(true);
    expect(checkExtraction(field("mobile"), { ...blank, digits: "9876543" }, "hi", "en").ok).toBe(false);
    expect(checkExtraction(field("mobile"), { ...blank, digits: "1234567890" }, "hi", "en").ok).toBe(false);
  });
});

describe("helpers", () => {
  it("converts Hindi and Gujarati numerals", () => {
    expect(toAsciiDigits("९८ ૭૬")).toBe("98 76");
  });

  it("groups digits the Indian way", () => {
    expect(formatIndianNumber(999)).toBe("999");
    expect(formatIndianNumber(1500)).toBe("1,500");
    expect(formatIndianNumber(10000000)).toBe("1,00,00,000");
  });

  it("detects the language from script, using Whisper's label for Latin letters", () => {
    expect(detectLanguage("રમેશ પટેલ", "hindi")).toBe("gu");
    expect(detectLanguage("रमेश कुमार", "english")).toBe("hi");
    expect(detectLanguage("Ramesh Kumar", "hindi")).toBe("hi");
    expect(detectLanguage("Ramesh Kumar", undefined)).toBe("en");
    expect(detectLanguage("1234", "english")).toBeNull();
  });
});
