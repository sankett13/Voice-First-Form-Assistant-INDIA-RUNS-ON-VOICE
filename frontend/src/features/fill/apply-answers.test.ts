// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { PublicField } from "@/lib/api/types";
import { applyAnswers, fieldAt } from "./apply-answers";

const field = (id: string): PublicField => ({ id, htmlId: `f-${id}`, type: "text", section: null, label: id, help: null, options: null, sensitive: false, mask: false });
const fields = [field("name"), field("mobile"), field("aadhaar")];

const HTML = `
<div class="fs-grid">
  <div class="fs-cell" data-cell="name"><div class="fs-label">Name</div><div class="fs-value" id="f-name" data-field="name"></div></div>
  <div class="fs-cell"><div class="fs-label">Mobile</div><div class="fs-value fs-boxes" id="f-mobile" data-boxes="10">${"<span class='fs-box'></span>".repeat(10)}</div></div>
  <div class="fs-cell"><div class="fs-label">Aadhaar</div><div class="fs-value fs-boxes" id="f-aadhaar" data-boxes="12" data-group="4" data-mask="1">${"<span class='fs-box'></span>".repeat(12)}</div></div>
</div>`;

let root: HTMLElement;
beforeEach(() => {
  root = document.createElement("div");
  root.innerHTML = HTML;
});

const text = (id: string) => root.querySelector(`#f-${id}`)!.textContent;
const boxes = (id: string) => [...root.querySelectorAll(`#f-${id} .fs-box`)].map((box) => box.textContent).join("");
const stateOf = (id: string) => root.querySelector(`#f-${id}`)!.closest<HTMLElement>(".fs-cell")!.dataset.state;

const base = { answers: {}, pending: null, active: [] as string[], pane: "form" as const, lang: "en" as const };

describe("applyAnswers", () => {
  it("writes each pane's own wording into the box with the field's id", () => {
    const answers = { name: { user: "રમેશ કુમાર", form: "Ramesh Kumar" } };
    applyAnswers(root, fields, { ...base, answers, pane: "form" });
    expect(text("name")).toBe("Ramesh Kumar");
    applyAnswers(root, fields, { ...base, answers, pane: "user" });
    expect(text("name")).toBe("રમેશ કુમાર");
  });

  it("draws numbers in the form's own digits, on a Gujarati form", () => {
    applyAnswers(root, fields, {
      ...base,
      lang: "gu",
      answers: { name: { user: "12 વર્ષ", form: "12 વર્ષ" }, mobile: { user: "9876543210", form: "9876543210" }, aadhaar: { user: "482190375516", form: "482190375516" } },
    });
    expect(text("name")).toBe("૧૨ વર્ષ");
    expect(boxes("mobile")).toBe("૯૮૭૬૫૪૩૨૧૦");
    expect(boxes("aadhaar")).toBe("••••••••૫૫૧૬");
  });

  it("keeps 0-9 on an English form", () => {
    applyAnswers(root, fields, { ...base, answers: { mobile: { user: "9876543210", form: "9876543210" } } });
    expect(boxes("mobile")).toBe("9876543210");
  });

  it("fills digit boxes and masks an Aadhaar number to its last four digits", () => {
    applyAnswers(root, fields, {
      ...base,
      answers: { mobile: { user: "9876543210", form: "9876543210" }, aadhaar: { user: "482190375516", form: "482190375516" } },
    });
    expect(boxes("mobile")).toBe("9876543210");
    expect(boxes("aadhaar")).toBe("••••••••5516");
    expect(root.querySelectorAll("#f-aadhaar .fs-box[data-gap]")).toHaveLength(2);
  });

  it("marks the box being asked, a proposed answer, and a stored one", () => {
    const answers = { name: { user: "A", form: "A" } };
    applyAnswers(root, fields, { ...base, answers, active: ["mobile"] });
    expect(stateOf("name")).toBe("done");
    expect(stateOf("mobile")).toBe("active");
    expect(stateOf("aadhaar")).toBeUndefined();

    applyAnswers(root, fields, { ...base, answers, pending: { mobile: { user: "9876543210", form: "9876543210" } }, active: ["mobile"] });
    expect(stateOf("mobile")).toBe("pending");
    expect(boxes("mobile")).toBe("9876543210");
  });

  it("empties a box when its answer is dropped", () => {
    applyAnswers(root, fields, { ...base, answers: { name: { user: "A", form: "A" } } });
    expect(text("name")).toBe("A");
    applyAnswers(root, fields, base);
    expect(text("name")).toBe("");
    expect(root.querySelector("#f-name")!.hasAttribute("data-filled")).toBe(false);
  });

  it("never turns an answer into markup", () => {
    applyAnswers(root, fields, { ...base, answers: { name: { user: "<img src=x onerror=alert(1)>", form: "<img src=x onerror=alert(1)>" } } });
    expect(root.querySelector("img")).toBeNull();
    expect(text("name")).toBe("<img src=x onerror=alert(1)>");
  });

  it("ignores a field whose element is missing", () => {
    expect(() => applyAnswers(root, [field("ghost")], { ...base, answers: { ghost: { user: "x", form: "x" } } })).not.toThrow();
  });
});

describe("fieldAt", () => {
  it("finds the field of the box that was clicked", () => {
    applyAnswers(root, fields, base);
    expect(fieldAt(root.querySelector(".fs-label"))).toBe("name");
    expect(fieldAt(document.body)).toBeNull();
    expect(fieldAt(null)).toBeNull();
  });
});
