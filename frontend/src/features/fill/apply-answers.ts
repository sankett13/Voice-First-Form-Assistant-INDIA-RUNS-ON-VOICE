/**
 * Puts answers into the printed form's HTML. Every fillable place is an element whose id is a
 * field's htmlId, so each answer lands in the box its question belongs to. The same markup
 * rules are used on the server for the print page (backend/src/services/document-service.ts).
 */
import { toNativeDigits, type Lang } from "@/i18n/languages";
import type { Answer, PublicField } from "@/lib/api/types";

export type Pane = "user" | "form";

export interface FillState {
  answers: Record<string, Answer>;
  /** An answer that was read back and awaits yes or no. */
  pending: Record<string, Answer> | null;
  /** Read from a document and still unconfirmed, while another box is being changed. */
  held?: Record<string, Answer> | null;
  /** The fields being asked right now. */
  active: readonly string[];
  /** Which wording to show: the applicant's own, or the form's language. */
  pane: Pane;
  /** The language this copy of the form is written in; numbers are drawn in its digits. */
  lang: Lang;
}

/** Shows only the last four digits. */
function mask(digits: string): string {
  return digits.length <= 4 ? digits : "•".repeat(digits.length - 4) + digits.slice(-4);
}

function setBoxes(element: HTMLElement, value: string, lang: Lang) {
  const shown = [...toNativeDigits(element.dataset.mask ? mask(value) : value, lang)];
  const group = Number(element.dataset.group ?? 0);
  element.querySelectorAll<HTMLElement>(".fs-box").forEach((box, index) => {
    const char = shown[index] ?? "";
    if (box.textContent !== char) box.textContent = char;
    if (group && index > 0 && index % group === 0) box.dataset.gap = "1";
  });
}

function setText(element: HTMLElement, value: string) {
  const current = element.querySelector(".fs-text")?.textContent ?? "";
  if (current === value) return;
  element.replaceChildren();
  if (value) {
    const span = document.createElement("span");
    span.className = "fs-text";
    span.textContent = value;
    element.append(span);
  }
}

export function applyAnswers(root: HTMLElement, fields: readonly PublicField[], { answers, pending, held, active, pane, lang }: FillState): void {
  for (const field of fields) {
    const element = root.querySelector<HTMLElement>(`[id="${field.htmlId}"]`);
    if (!element) continue;
    const cell = element.closest<HTMLElement>(".fs-cell");

    const proposed = pending?.[field.id];
    const waiting = held?.[field.id];
    const stored = answers[field.id];
    const value = (proposed ?? waiting ?? stored)?.[pane] ?? "";

    if (Number(element.dataset.boxes ?? 0) > 0) setBoxes(element, value, lang);
    else setText(element, toNativeDigits(value, lang));

    if (value) element.dataset.filled = "1";
    else delete element.dataset.filled;

    if (cell) {
      cell.dataset.cell = field.id;
      cell.dataset.clickable = "1";
      const state = proposed ? "pending" : active.includes(field.id) ? "active" : waiting ? "pending" : stored ? "done" : "";
      if (state) cell.dataset.state = state;
      else delete cell.dataset.state;
    }
  }
}

/** The field id of the box that was clicked, if any. */
export function fieldAt(target: EventTarget | null): string | null {
  return target instanceof HTMLElement ? (target.closest<HTMLElement>("[data-cell]")?.dataset.cell ?? null) : null;
}
