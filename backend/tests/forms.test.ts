import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import { FormRegistry } from "../src/domain/form-registry";
import { LANGUAGES } from "../src/domain/languages";
import { buildUnits } from "../src/services/conversation-service";
import { documentHtml, fillHtml, loadSheetCss } from "../src/services/document-service";

const registry = new FormRegistry(path.resolve(__dirname, "..", "forms"));

describe("form files", () => {
  it("has every form in every language", () => {
    expect(registry.list().length).toBeGreaterThanOrEqual(3);
    for (const form of registry.list()) expect(form.languages).toEqual([...LANGUAGES]);
  });

  it("ties every question to exactly one place in the html", () => {
    for (const { formId } of registry.list()) {
      for (const lang of LANGUAGES) {
        const variant = registry.find(formId, lang)!;
        const $ = cheerio.load(variant.html, null, false);
        for (const field of variant.fields) {
          expect($(`[id="${field.htmlId}"]`).length, `${formId}/${lang}/${field.id}`).toBe(1);
        }
      }
    }
  });

  it("asks a real question, not the label read out", () => {
    for (const { formId } of registry.list()) {
      for (const field of registry.find(formId, "en")!.fields) {
        expect(field.question.endsWith("?") || field.question.endsWith("."), field.id).toBe(true);
        expect(field.question).not.toBe(field.label);
        expect(field.extraction.instructions.length, field.id).toBeGreaterThan(20);
      }
    }
  });

  it("stops at start-up when a variant's html lacks a field's element", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bad-forms-"));
    try {
      const variant = structuredClone(registry.find("scholarship", "en")!);
      variant.html = variant.html.replace('id="f-dob"', 'id="f-something-else"');
      fs.mkdirSync(path.join(dir, "scholarship"));
      fs.writeFileSync(path.join(dir, "scholarship", "en.json"), JSON.stringify(variant));
      expect(() => new FormRegistry(dir)).toThrow(/no element with id "f-dob"/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("stops at start-up when language variants disagree about the fields", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bad-forms-"));
    try {
      const en = registry.find("scholarship", "en")!;
      const hi = structuredClone(registry.find("scholarship", "hi")!);
      hi.fields = hi.fields.filter((field) => field.id !== "dob");
      hi.html = hi.html.replace('id="f-dob"', 'id="gone"');
      fs.mkdirSync(path.join(dir, "scholarship"));
      fs.writeFileSync(path.join(dir, "scholarship", "en.json"), JSON.stringify(en));
      fs.writeFileSync(path.join(dir, "scholarship", "hi.json"), JSON.stringify(hi));
      expect(() => new FormRegistry(dir)).toThrow(/different fields/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("stops at start-up when the forms folder is missing", () => {
    expect(() => new FormRegistry(path.resolve(__dirname, "no-such-folder"))).toThrow(/not found/);
  });
});

describe("buildUnits", () => {
  it("asks one question per field by default", () => {
    const variant = registry.find("domicile-certificate", "en")!;
    expect(buildUnits(variant)).toHaveLength(variant.fields.length);
  });

  it("asks fields that share an askGroup together, in one question", () => {
    const variant = structuredClone(registry.find("domicile-certificate", "en")!);
    variant.fields[0].askGroup = "name";
    variant.fields[1].askGroup = "name";
    const units = buildUnits(variant);
    expect(units[0]).toEqual({ id: "name", fieldIds: [variant.fields[0].id, variant.fields[1].id] });
    expect(units).toHaveLength(variant.fields.length - 1);
  });
});

describe("fillHtml", () => {
  const variant = registry.find("domicile-certificate", "en")!;

  it("writes text into the element with the field's id", () => {
    const html = fillHtml(variant, { applicant_name: { user: "रमेश कुमार", form: "Ramesh Kumar" } }, "form");
    const $ = cheerio.load(html, null, false);
    expect($("#f-applicant_name").text()).toBe("Ramesh Kumar");
    expect($("#f-applicant_name").closest(".fs-cell").attr("data-state")).toBe("done");
    expect($("#f-dob").text()).toBe("");
  });

  it("uses the applicant's wording in the user pane", () => {
    const $ = cheerio.load(fillHtml(variant, { applicant_name: { user: "રમેશ કુમાર", form: "Ramesh Kumar" } }, "user"), null, false);
    expect($("#f-applicant_name").text()).toBe("રમેશ કુમાર");
  });

  it("fills digit boxes and masks Aadhaar to the last four digits", () => {
    const html = fillHtml(variant, { mobile: { user: "9876543210", form: "9876543210" }, aadhaar: { user: "482190375516", form: "482190375516" } }, "form");
    const $ = cheerio.load(html, null, false);
    expect($("#f-mobile .fs-box").map((_, box) => $(box).text()).get().join("")).toBe("9876543210");
    expect($("#f-aadhaar .fs-box").map((_, box) => $(box).text()).get().join("")).toBe("••••••••5516");
    expect($("#f-aadhaar .fs-box[data-gap]").length).toBe(2);
  });

  it("prints numbers in the form's own digits", () => {
    const gujarati = registry.find("domicile-certificate", "gu")!;
    const html = fillHtml(gujarati, { mobile: { user: "9876543210", form: "9876543210" }, aadhaar: { user: "482190375516", form: "482190375516" } }, "form");
    const $ = cheerio.load(html, null, false);
    expect($("#f-mobile .fs-box").map((_, box) => $(box).text()).get().join("")).toBe("૯૮૭૬૫૪૩૨૧૦");
    expect($("#f-aadhaar .fs-box").map((_, box) => $(box).text()).get().join("")).toBe("••••••••૫૫૧૬");
  });

  it("escapes what is written, so an answer can never inject markup", () => {
    const $ = cheerio.load(fillHtml(variant, { applicant_name: { user: "<script>x</script>", form: "<script>x</script>" } }, "form"), null, false);
    expect($("script").length).toBe(0);
    expect($("#f-applicant_name").text()).toBe("<script>x</script>");
  });

  it("makes a standalone print page with the stylesheet and no script", () => {
    const page = documentHtml(variant, {}, "form", loadSheetCss());
    expect(page.startsWith("<!doctype html>")).toBe(true);
    expect(page).toContain(".fs-sheet");
    expect(page).not.toContain("<script");
  });
});
