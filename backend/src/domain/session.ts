import type { Lang } from "./languages";

/**
 * Where an applicant is. The server owns this, so the browser can be refreshed or replaced
 * and the conversation carries on.
 */
export type Stage =
  | "language_detect" // waiting for the applicant to say their name, so the language can be detected
  | "language_confirm" // asked "is your language X?"
  | "form_language" // which language the form is written in
  | "form_select" // which form
  | "asking" // a question is out and an answer is expected
  | "confirming" // an answer was read back and a yes or no is expected
  | "review"; // every question is answered or skipped

/** A value as stored: the applicant's wording and the form's. */
export interface Answer {
  user: string;
  form: string;
}

/** One spoken question. Usually one field; fields that share an askGroup are asked together. */
export interface AskUnit {
  id: string;
  fieldIds: string[];
}

export interface Pending {
  unitIndex: number;
  /** What the applicant said, as heard. */
  heard: string;
  answers: Record<string, Answer>;
  /** Read from a photo of a card: it can cover many questions, and is taken or left as a whole. */
  fromCard?: boolean;
  /** Values from a card uploaded before this one and not yet accepted. A "no" goes back to these. */
  earlier?: Record<string, Answer>;
}

/** One exchange about a question. Kept per question so later turns have context (later phase). */
export interface TurnLog {
  role: "applicant" | "assistant";
  text: string;
}

/** What is kept about the current question between turns, before anything is stored. */
export interface Draft {
  unitIndex: number;
  /** Values read back and turned down, so the applicant can correct just the wrong part. */
  rejected?: Record<string, string>;
  /** Digits of a long number said so far, when it is said a few at a time. */
  digits?: string;
}

export interface Session {
  id: string;
  createdAt: number;
  updatedAt: number;
  stage: Stage;
  lang: Lang | null;
  /** The language detected from the first utterance, waiting to be confirmed. */
  candidateLang: Lang | null;
  /** What the applicant said when asked for their name. */
  heardName: string;
  /** How many times a detected language was rejected. */
  languageRejections: number;
  formLang: Lang | null;
  formId: string | null;
  units: AskUnit[];
  unitIndex: number;
  answers: Record<string, Answer>;
  skipped: string[];
  pending: Pending | null;
  draft: Draft | null;
  /** One box being changed while the values read from a document still wait for a yes. */
  edit: { fieldId: string; card: Pending } | null;
  /** Misunderstood turns in a row on the current question. */
  failures: number;
  /** Replies to a read-back that were neither yes nor no. */
  unclearConfirmations: number;
  history: Record<string, TurnLog[]>;
}

export function newSession(id: string, now = Date.now()): Session {
  return {
    id,
    createdAt: now,
    updatedAt: now,
    stage: "language_detect",
    lang: null,
    candidateLang: null,
    heardName: "",
    languageRejections: 0,
    formLang: null,
    formId: null,
    units: [],
    unitIndex: 0,
    answers: {},
    skipped: [],
    pending: null,
    draft: null,
    edit: null,
    failures: 0,
    unclearConfirmations: 0,
    history: {},
  };
}
