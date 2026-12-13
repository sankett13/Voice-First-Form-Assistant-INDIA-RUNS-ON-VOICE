import type { Lang } from "@/i18n/languages";
import { api } from "../client";
import type { FormSummary, FormVariant } from "../types";

export const formsService = {
  /** With both languages: only the forms that exist in both. */
  async list(query: { userLang?: Lang; formLang?: Lang } = {}): Promise<FormSummary[]> {
    return (await api.get<FormSummary[]>("/forms", { params: query })).data;
  },
  async get(formId: string, lang: Lang): Promise<FormVariant> {
    return (await api.get<FormVariant>(`/forms/${formId}/${lang}`)).data;
  },
  /** The stylesheet of the printed form. It lives with the forms on the server. */
  async styles(): Promise<string> {
    return (await api.get<string>("/forms/styles.css", { responseType: "text", transformResponse: (data: string) => data })).data;
  },
};
