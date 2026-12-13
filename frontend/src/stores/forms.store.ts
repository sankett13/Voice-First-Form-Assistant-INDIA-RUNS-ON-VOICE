/** The form catalogue: which forms exist, each form's HTML per language, and the sheet stylesheet. */
import { create } from "zustand";
import type { Lang } from "@/i18n/languages";
import { formsService } from "@/lib/api/services/forms.service";
import type { FormSummary, FormVariant } from "@/lib/api/types";

interface FormsState {
  /** The forms available for each pair of languages, keyed "userLang:formLang". */
  lists: Record<string, FormSummary[]>;
  variants: Record<string, FormVariant>;
  sheetCss: string | null;

  loadList(userLang: Lang, formLang: Lang): Promise<void>;
  loadVariant(formId: string, lang: Lang): Promise<FormVariant>;
  loadStyles(): Promise<void>;
}

const inflight = new Map<string, Promise<unknown>>();

/** One request at a time per key, however many components ask. */
function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = run().finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}

export const useFormsStore = create<FormsState>()((set, get) => ({
  lists: {},
  variants: {},
  sheetCss: null,

  loadList: async (userLang, formLang) => {
    const key = `${userLang}:${formLang}`;
    if (get().lists[key]) return;
    const list = await once(`list:${key}`, () => formsService.list({ userLang, formLang }));
    set((state) => ({ lists: { ...state.lists, [key]: list } }));
  },

  loadVariant: async (formId, lang) => {
    const key = `${formId}:${lang}`;
    const cached = get().variants[key];
    if (cached) return cached;
    const variant = await once(`variant:${key}`, () => formsService.get(formId, lang));
    set((state) => ({ variants: { ...state.variants, [key]: variant } }));
    return variant;
  },

  loadStyles: async () => {
    if (get().sheetCss !== null) return;
    const css = await once("styles", () => formsService.styles());
    set({ sheetCss: css });
  },
}));
