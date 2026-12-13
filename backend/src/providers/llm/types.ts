import type { FieldReading } from "../../domain/answers";
import type { DocumentType } from "../../domain/documents";
import type { FieldDefinition } from "../../domain/form-schema";
import type { Lang } from "../../domain/languages";

/**
 * What the applicant's turn was. Only answer, unclear and skip are acted on today; the others
 * are part of the contract so two-way clarification can be added without changing it.
 */
export const INTENTS = ["answer", "unclear", "skip", "question_back", "needs_clarification", "correction"] as const;
export type Intent = (typeof INTENTS)[number];

export interface TurnInterpretation {
  intent: Intent;
  /** One reading per field the model could fill. */
  readings: FieldReading[];
  /** 0 to 1: how sure the model is that the readings are right. */
  confidence: number;
  /** What to tell the applicant when their reply cannot be used yet, in their language. */
  clarification: string | null;
}

export interface InterpretInput {
  transcript: string;
  userLang: Lang;
  formLang: Lang;
  /** The question that was asked. */
  question: string;
  /** The fields this question fills (usually one), from the applicant-language variant. */
  fields: FieldDefinition[];
  /** Values by field id that were read back and not accepted: this turn may correct part of them. */
  previous?: Record<string, string>;
  /** Confirmed answers to other questions, by label. Context only; never Aadhaar or mobile. */
  known?: Record<string, string>;
  /** Facts about the form, for answering the applicant's own questions. */
  facts?: string;
}

export type YesNo = "yes" | "no" | "unclear";

export interface CardInput {
  images: { buffer: Buffer; mimeType: string }[];
  userLang: Lang;
  formLang: Lang;
  /** The documents this form takes. Any other picture is read as "other". */
  documents: DocumentType[];
  /** The boxes a card can fill, from the applicant-language variant. */
  fields: FieldDefinition[];
}

export interface CardReading {
  card: DocumentType | "other";
  readings: FieldReading[];
}

/** Reads an applicant's turn. The result is always checked by code before it reaches the form. */
export interface AnswerInterpreter {
  /** False when only the rule-based fallback is available. */
  readonly smart: boolean;
  interpret(input: InterpretInput): Promise<TurnInterpretation>;
  /** For replies the plain yes/no rules do not understand. */
  classifyYesNo(text: string, lang: Lang): Promise<YesNo>;
  /** Present only when the model can read images. */
  readCard?(input: CardInput): Promise<CardReading>;
}
