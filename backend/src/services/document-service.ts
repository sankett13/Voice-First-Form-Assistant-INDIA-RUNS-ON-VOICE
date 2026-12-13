import * as cheerio from "cheerio";
import fs from "node:fs";
import path from "node:path";
import type { FormVariant } from "../domain/form-schema";
import { toNativeDigits } from "../domain/languages";
import type { Answer } from "../domain/session";

export type Pane = "user" | "form";

/** The stylesheet of the printed form. One file, shared by the app and the print document. */
export function loadSheetCss(assetsDir = path.resolve(__dirname, "..", "..", "assets")): string {
  return fs.readFileSync(path.join(assetsDir, "form-sheet.css"), "utf8");
}

/** Shows only the last four digits, as the on-screen form does. */
function mask(digits: string): string {
  return digits.length <= 4 ? digits : "•".repeat(digits.length - 4) + digits.slice(-4);
}

/**
 * Puts answers into the form's HTML. Every fillable place is found by its id (the field's
 * htmlId), so a question's answer always lands in the right box.
 */
export function fillHtml(variant: FormVariant, answers: Record<string, Answer>, pane: Pane): string {
  const $ = cheerio.load(variant.html, null, false);

  for (const field of variant.fields) {
    const answer = answers[field.id];
    if (!answer) continue;
    const element = $(`[id="${field.htmlId}"]`);
    if (!element.length) continue;
    // Numbers are drawn in the form's own digits (૧૨૩ on a Gujarati form); the answer keeps 0–9.
    const value = answer[pane];
    const native = (text: string) => toNativeDigits(text, variant.language);

    const boxes = Number(element.attr("data-boxes") ?? 0);
    if (boxes > 0) {
      const shown = [...native(element.attr("data-mask") ? mask(value) : value)];
      const group = Number(element.attr("data-group") ?? 0);
      element.children(".fs-box").each((index, box) => {
        $(box).text(shown[index] ?? "");
        if (group && index > 0 && index % group === 0) $(box).attr("data-gap", "1");
      });
    } else {
      element.empty().append($('<span class="fs-text"></span>').text(native(value)));
    }
    element.attr("data-filled", "1");
    element.closest(".fs-cell").attr("data-state", "done");
  }

  return $.html();
}

const PRINT_CSS = "@page{size:A4;margin:12mm}body{margin:0;background:#fff}.fs-sheet{margin:0 auto}";

/** A standalone page that prints the filled form. Nothing in it runs script. */
export function documentHtml(variant: FormVariant, answers: Record<string, Answer>, pane: Pane, css: string): string {
  const title = variant.title.replace(/[<>&]/g, "");
  return [
    "<!doctype html>",
    `<html lang="${variant.language}">`,
    `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>`,
    `<style>${css}${PRINT_CSS}</style></head>`,
    `<body>${fillHtml(variant, answers, pane)}</body>`,
    "</html>",
  ].join("\n");
}
