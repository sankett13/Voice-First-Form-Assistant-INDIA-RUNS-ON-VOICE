import { describe, expect, it } from "vitest";
import { devanagariToGujarati, extractName } from "../src/domain/script";

describe("devanagariToGujarati", () => {
  it.each([
    ["रमेश कुमार", "રમેશ કુમાર"],
    ["सुनीता शर्मा", "સુનીતા શર્મા"],
    ["लक्ष्मी देवी", "લક્ષ્મી દેવી"],
    ["ज्ञानेश्वर", "જ્ઞાનેશ્વર"],
    ["श्रीकृष्ण", "શ્રીકૃષ્ણ"],
    ["डॉली", "ડૉલી"],
    ["चाँदनी", "ચાઁદની"],
  ])("converts %s to %s", (hindi, gujarati) => {
    expect(devanagariToGujarati(hindi)).toEqual({ text: gujarati, unmapped: [] });
  });

  it("drops the nukta, in both precomposed and combined forms", () => {
    expect(devanagariToGujarati("फ़िरोज़").text).toBe("ફિરોજ");
    expect(devanagariToGujarati("फ़िरोज़").text).toBe("ફિરોજ");
  });

  it("leaves non-Devanagari text unchanged", () => {
    expect(devanagariToGujarati("Ramesh 12").text).toBe("Ramesh 12");
  });

  it("reports characters that have no Gujarati equivalent", () => {
    expect(devanagariToGujarati("ऄ").unmapped).toEqual(["ऄ"]);
  });
});

describe("extractName", () => {
  it("removes the surrounding sentence", () => {
    expect(extractName("मेरा नाम रमेश कुमार है।")).toBe("रमेश कुमार");
    expect(extractName("मेरा पूरा नाम सुनीता शर्मा है")).toBe("सुनीता शर्मा");
  });

  it("keeps a name spoken on its own", () => {
    expect(extractName("रमेश कुमार")).toBe("रमेश कुमार");
  });
});
