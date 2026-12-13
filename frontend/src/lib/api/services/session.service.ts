import type { Lang } from "@/i18n/languages";
import { api } from "../client";
import type { RewindStep, SessionSnapshot, TurnResult } from "../types";

/** What the applicant sent: a recording, or typed text. */
export type Input = { audio: Blob } | { text: string };

function body(input: Input): FormData | { text: string } {
  if ("text" in input) return { text: input.text };
  const form = new FormData();
  const extension = input.audio.type.includes("mp4") ? "m4a" : input.audio.type.includes("ogg") ? "ogg" : "webm";
  form.append("audio", input.audio, `answer.${extension}`);
  return form;
}

const turn = async (path: string, data?: unknown, signal?: AbortSignal) => (await api.post<TurnResult>(path, data, { signal })).data;

/** The conversation: one call per step. Each returns the new state and what to say next. */
export const sessionService = {
  async create(): Promise<SessionSnapshot> {
    return (await api.post<SessionSnapshot>("/sessions")).data;
  },
  async get(id: string): Promise<SessionSnapshot> {
    return (await api.get<SessionSnapshot>(`/sessions/${id}`)).data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/sessions/${id}`);
  },

  // Step 1: language
  detectLanguage: (id: string, input: Input, signal?: AbortSignal) => turn(`/sessions/${id}/language/detect`, body(input), signal),
  confirmLanguage: (id: string, input: Input | { decision: "yes" | "no" }, signal?: AbortSignal) =>
    turn(`/sessions/${id}/language/confirm`, "decision" in input ? input : body(input), signal),
  setLanguage: (id: string, lang: Lang) => turn(`/sessions/${id}/language`, { lang }),

  // Step 2: form language, then the form
  chooseFormLanguage: (id: string, input: Input | { lang: Lang }, signal?: AbortSignal) =>
    turn(`/sessions/${id}/form-language`, "lang" in input ? input : body(input), signal),
  selectForm: (id: string, input: Input | { formId: string }, signal?: AbortSignal) =>
    turn(`/sessions/${id}/form`, "formId" in input ? input : body(input), signal),

  // Step 3: the questions
  answer: (id: string, input: Input, signal?: AbortSignal) => turn(`/sessions/${id}/answer`, body(input), signal),
  confirm: (id: string, input: Input | { decision: "yes" | "no" }, signal?: AbortSignal) =>
    turn(`/sessions/${id}/confirm`, "decision" in input ? input : body(input), signal),
  /** Photos of an Aadhaar or PAN card, to fill what is printed on it. */
  readCard: (id: string, photos: Blob[], signal?: AbortSignal) => {
    const form = new FormData();
    photos.forEach((photo, index) => form.append("card", photo, `card-${index + 1}.jpg`));
    return turn(`/sessions/${id}/card`, form, signal);
  },
  skip: (id: string) => turn(`/sessions/${id}/skip`),
  goto: (id: string, target: { fieldId: string } | { previous: true }) => turn(`/sessions/${id}/goto`, target),
  rewind: (id: string, step: RewindStep) => turn(`/sessions/${id}/rewind`, { step }),

  /** The filled form as a standalone, printable HTML page. */
  async document(id: string, pane: "user" | "form"): Promise<string> {
    return (await api.get<string>(`/sessions/${id}/document`, { params: { pane }, responseType: "text", transformResponse: (data: string) => data })).data;
  },
};
