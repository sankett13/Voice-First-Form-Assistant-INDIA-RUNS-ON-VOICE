import { describe, expect, it } from "vitest";
import { parseFormChoice, parseLanguageName } from "../src/domain/choices";
import { detectLanguage, langFromSarvamCode, LANGUAGE_INFO, LANGUAGES } from "../src/domain/languages";
import { promptText, PROMPTS, speakValue, readback } from "../src/domain/prompts";
import { parseYesNo } from "../src/domain/yes-no";
import { toAsciiDigits } from "../src/domain/answers";
import type { FieldDefinition } from "../src/domain/form-schema";

describe("the six languages", () => {
  it("are Hindi, English, Gujarati, Marathi, Bengali and Kannada, each with a Sarvam code", () => {
    expect([...LANGUAGES]).toEqual(["hi", "en", "gu", "mr", "bn", "kn"]);
    expect(LANGUAGES.map((lang) => LANGUAGE_INFO[lang].sarvam)).toEqual(["hi-IN", "en-IN", "gu-IN", "mr-IN", "bn-IN", "kn-IN"]);
    expect(langFromSarvamCode("MR-in")).toBe("mr");
    expect(langFromSarvamCode("ta-IN")).toBeNull();
  });

  it("have every spoken prompt written out", () => {
    for (const key of Object.keys(PROMPTS) as (keyof typeof PROMPTS)[]) {
      for (const lang of LANGUAGES) expect(promptText(key, lang).trim().length, `${key}/${lang}`).toBeGreaterThan(3);
    }
  });
});

describe("detectLanguage", () => {
  it.each<[string, string | null, string | null]>([
    ["હિતેશ પટેલ", null, "gu"],
    ["রমেশ কুমার", null, "bn"],
    ["ರಮೇಶ್ ಕುಮಾರ್", null, "kn"],
    ["रमेश कुमार", null, "hi"],
    ["रमेश कुमार", "mr-IN", "mr"],
    ["रमेश कुमार", "hi-IN", "hi"],
    ["Ramesh Kumar", null, "en"],
    ["Ramesh Kumar", "bn-IN", "bn"],
    ["", "kn-IN", "kn"],
    ["", null, null],
  ])("%s (%s) is %s", (text, label, expected) => {
    expect(detectLanguage(text, label)).toBe(expected);
  });

  it("goes by the script that dominates a mixed utterance", () => {
    expect(detectLanguage("রমেশ Kumar Sharma", "en-IN")).toBe("en");
    expect(detectLanguage("রমেশ কুমার শর্মা Dr", null)).toBe("bn");
  });
});

describe("spoken language names", () => {
  it.each<[string, string]>([
    ["Marathi", "mr"],
    ["मराठी", "mr"],
    ["bangla", "bn"],
    ["বাংলা", "bn"],
    ["kannada", "kn"],
    ["ಕನ್ನಡ", "kn"],
    ["हिंदी", "hi"],
    ["ગુજરાતી", "gu"],
    ["ইংরেজি", "en"],
  ])("%s is %s", (said, lang) => {
    expect(parseLanguageName(said)).toBe(lang);
  });

  it("is not guessed from several names", () => {
    expect(parseLanguageName("Hindi Marathi")).toBeNull();
  });
});

describe("parseYesNo in every language", () => {
  it.each(["yes", "हाँ", "હા", "होय", "হ্যাঁ", "ಹೌದು", "ठीक है", "बरोबर आहे", "ঠিক আছে", "ಸರಿ"])("%s is yes", (said) => {
    expect(parseYesNo(said)).toBe("yes");
  });
  it.each(["no", "नहीं", "ના", "नाही", "না", "ಇಲ್ಲ", "गलत", "चूक", "ভুল", "ತಪ್ಪು"])("%s is no", (said) => {
    expect(parseYesNo(said)).toBe("no");
  });
  it("does not guess at a mixed or unknown reply", () => {
    expect(parseYesNo("হ্যাঁ না")).toBeNull();
    expect(parseYesNo("maybe later")).toBeNull();
  });
});

describe("choosing a form by place in the list", () => {
  const forms = [
    { id: "a", keywords: ["alpha"] },
    { id: "b", keywords: ["beta"] },
    { id: "c", keywords: ["gamma"] },
  ];
  it.each<[string, string]>([
    ["दुसरा", "b"],
    ["তৃতীয়", "c"],
    ["ಮೊದಲ", "a"],
    ["ಎರಡನೇ", "b"],
  ])("%s picks %s", (said, id) => {
    expect(parseFormChoice(said, forms)).toBe(id);
  });
});

describe("digits and values in every script", () => {
  it("turns Bengali and Kannada numerals into digits", () => {
    expect(toAsciiDigits("৯৮৭৬ ೫೪೩")).toBe("9876 543");
  });

  const field = (type: FieldDefinition["type"]) => ({ type }) as FieldDefinition;
  it("reads dates, amounts and digits aloud in each language", () => {
    expect(speakValue(field("date"), "15/08/1985", "kn")).toBe("15 ಆಗಸ್ಟ್ 1985");
    expect(speakValue(field("date"), "05/01/1990", "bn")).toBe("5 জানুয়ারি 1990");
    expect(speakValue(field("amount"), "1,20,000", "mr")).toBe("1,20,000 रुपये");
    expect(speakValue(field("mobile"), "98765", "bn")).toBe("9 8 7 6 5");
  });

  it("builds the read-back sentence in the applicant's language", () => {
    expect(readback(["Hitesh"], "kn")).toBe("ನೀವು ಹೇಳಿದ್ದು: Hitesh. ಇದು ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.");
  });
});

describe("naming a language loosely", () => {
  it.each([
    ["Gujarat", "gu"],
    ["gujrat.", "gu"],
    ["ગુજરાત", "gu"],
    ["ગુજરાતીમાં", "gu"],
    ["मुझे गुजरात की भाषा चाहिए", "gu"],
    ["Bengal", "bn"],
    ["Canada", "kn"],
    ["angrezi", "en"],
    ["अंग्रेज़ी में", "en"],
    ["ಕನ್ನಡದಲ್ಲಿ", "kn"],
    ["मराठीत", "mr"],
    ["हिंदी", "hi"],
  ])("%s means %s", (said, lang) => {
    expect(parseLanguageName(said)).toBe(lang);
  });

  it("chooses nothing when two languages, or none, are named", () => {
    expect(parseLanguageName("Hindi or Gujarati")).toBeNull();
    expect(parseLanguageName("Ramesh Marathe")).toBeNull();
    expect(parseLanguageName("Bengaluru")).toBeNull();
  });
});
