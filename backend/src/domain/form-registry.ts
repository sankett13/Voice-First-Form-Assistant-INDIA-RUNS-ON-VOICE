import fs from "node:fs";
import path from "node:path";
import { ZodError } from "zod";
import { formVariantSchema, type FormVariant } from "./form-schema";
import { LANGUAGES, type Lang } from "./languages";

export interface FormSummary {
  formId: string;
  languages: Lang[];
  /** Display text per language, for pickers. */
  titles: Partial<Record<Lang, string>>;
  sectors: Partial<Record<Lang, string>>;
  abouts: Partial<Record<Lang, string>>;
  keywords: string[];
}

/** Loads and checks every form file once. A bad file stops the server at start-up. */
export class FormRegistry {
  private readonly forms = new Map<string, Map<Lang, FormVariant>>();

  constructor(readonly dir: string) {
    if (!fs.existsSync(dir)) throw new Error(`Forms folder not found: ${dir}`);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      for (const file of fs.readdirSync(path.join(dir, entry.name))) {
        if (!file.endsWith(".json")) continue;
        const filePath = path.join(dir, entry.name, file);
        let variant: FormVariant;
        try {
          variant = formVariantSchema.parse(JSON.parse(fs.readFileSync(filePath, "utf8")));
        } catch (error) {
          const reason = error instanceof ZodError ? error.issues.map((issue) => `${issue.path.join(".") || "file"}: ${issue.message}`).join("; ") : String(error);
          throw new Error(`Invalid form file ${path.relative(dir, filePath)}: ${reason}`);
        }
        if (variant.formId !== entry.name || `${variant.language}.json` !== file) {
          throw new Error(`Form file ${path.relative(dir, filePath)} must be forms/<formId>/<language>.json matching its contents`);
        }
        const variants = this.forms.get(variant.formId) ?? new Map<Lang, FormVariant>();
        variants.set(variant.language, variant);
        this.forms.set(variant.formId, variants);
      }
    }
    this.checkVariantsAgree();
  }

  /** All language variants of a form must describe the same fields. */
  private checkVariantsAgree() {
    for (const [formId, variants] of this.forms) {
      const [first, ...rest] = [...variants.values()];
      for (const other of rest) {
        if (first.documents.join() !== other.documents.join()) {
          throw new Error(`Form ${formId}: the ${first.language} and ${other.language} variants take different documents`);
        }
        const a = first.fields.map((f) => `${f.id}:${f.type}:${f.htmlId}:${(f.options ?? []).map((o) => o.id).join("|")}`);
        const b = other.fields.map((f) => `${f.id}:${f.type}:${f.htmlId}:${(f.options ?? []).map((o) => o.id).join("|")}`);
        if (a.join(",") !== b.join(",")) {
          throw new Error(`Form ${formId}: the ${first.language} and ${other.language} variants have different fields`);
        }
      }
    }
  }

  has(formId: string): boolean {
    return this.forms.has(formId);
  }

  languagesOf(formId: string): Lang[] {
    return LANGUAGES.filter((lang) => this.forms.get(formId)?.has(lang));
  }

  /** The variant in a language, or null if that language is not available for the form. */
  find(formId: string, lang: Lang): FormVariant | null {
    return this.forms.get(formId)?.get(lang) ?? null;
  }

  list(): FormSummary[] {
    return [...this.forms.entries()].map(([formId, variants]) => {
      const summary: FormSummary = { formId, languages: this.languagesOf(formId), titles: {}, sectors: {}, abouts: {}, keywords: [] };
      for (const [lang, variant] of variants) {
        summary.titles[lang] = variant.title;
        summary.sectors[lang] = variant.sector;
        summary.abouts[lang] = variant.about;
        summary.keywords.push(...variant.keywords);
      }
      return summary;
    });
  }
}
