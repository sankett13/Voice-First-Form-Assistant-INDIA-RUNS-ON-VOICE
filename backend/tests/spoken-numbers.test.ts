import { describe, expect, it } from "vitest";
import {
  checkMobileGroup,
  digitsToHindiSpeech,
  isIndianMobileNumber,
  parseAmount,
  parseDigits,
} from "../src/domain/spoken-numbers";

describe("parseAmount", () => {
  it.each<[string, number]>([
    ["डेढ़ लाख", 150_000],
    ["डेढ लाख रुपये", 150_000],
    ["1.5 लाख", 150_000],
    ["1,50,000", 150_000],
    ["₹1,50,000", 150_000],
    ["१५०००० रुपए", 150_000],
    ["एक लाख पचास हज़ार", 150_000],
    ["एक लाख पचास हजार", 150_000],
    ["ढाई लाख", 250_000],
    ["सवा लाख", 125_000],
    ["सवा दो लाख", 225_000],
    ["साढ़े तीन लाख", 350_000],
    ["पौने दो लाख", 175_000],
    ["ढाई सौ", 250],
    ["एक सौ पचास हज़ार", 150_000],
    ["दो करोड़ पांच लाख", 20_500_000],
    ["पचासी हज़ार", 85_000],
    ["मेरी सालाना आय दो लाख रुपये है", 200_000],
    ["ढाई लाख रूपए", 250_000],
    ["2.5लाख", 250_000],
    ["₹2.5 लाख रु", 250_000],
    ["250000/-", 250_000],
  ])("reads %s as %d", (spoken, expected) => {
    expect(parseAmount(spoken)).toBe(expected);
  });

  it.each([
    "",
    "पता नहीं",
    "दो तीन लाख",
    "लगभग दो लाख",
    "दस हज़ार महीना",
    "दो से तीन लाख",
    "पचास हज़ार एक लाख",
    "डेढ़",
    "साढ़े",
  ])("refuses to guess for %j", (spoken) => {
    expect(parseAmount(spoken)).toBeNull();
  });
});

describe("parseDigits", () => {
  it.each([
    ["नौ आठ सात छह पांच चार तीन दो एक शून्य", "9876543210"],
    ["9876543210", "9876543210"],
    ["98765 43210", "9876543210"],
    ["९८७६५ ४३२१०", "9876543210"],
    ["अट्ठानवे छिहत्तर चौवन बत्तीस दस", "9876543210"],
    ["nine eight डबल सात", "9877"],
    ["ट्रिपल आठ", "888"],
    ["मेरा मोबाइल नंबर 98765-43210 है", "9876543210"],
  ])("reads %s as %s", (spoken, expected) => {
    expect(parseDigits(spoken)).toBe(expected);
  });

  it.each(["", "नौ आठ पता नहीं", "डबल", "डबल पच्चीस", "सौ"])("rejects %j", (spoken) => {
    expect(parseDigits(spoken)).toBeNull();
  });
});

describe("mobile numbers", () => {
  it("needs ten digits starting with 6 to 9", () => {
    expect(isIndianMobileNumber("9876543210")).toBe(true);
    expect(isIndianMobileNumber("987654321")).toBe(false);
    expect(isIndianMobileNumber("1234567890")).toBe(false);
  });

  it("is read back one digit at a time", () => {
    expect(digitsToHindiSpeech("9806")).toBe("नौ, आठ, शून्य, छह");
  });
});

describe("checkMobileGroup", () => {
  it("accepts exactly five digits", () => {
    expect(checkMobileGroup("नौ सात आठ तीन चार", 0)).toEqual({ ok: true, digits: "97834" });
    expect(checkMobileGroup("51234", 1)).toEqual({ ok: true, digits: "51234" });
  });

  it.each(["9783", "978345"])("rejects the wrong length without padding or trimming: %s", (heard) => {
    expect(checkMobileGroup(heard, 0)).toEqual({ ok: false, heard, reason: "wrong-length" });
  });

  it("checks the starting digit of the first group only", () => {
    expect(checkMobileGroup("12345", 0)).toMatchObject({ ok: false, reason: "wrong-start" });
    expect(checkMobileGroup("12345", 1)).toMatchObject({ ok: true });
  });

  it("rejects words that are not digits", () => {
    expect(checkMobileGroup("पता नहीं", 1)).toEqual({ ok: false, heard: null, reason: "unclear" });
  });
});
