/** The shapes the backend returns. Kept in step with backend/src/services/conversation-service.ts. */
import type { Lang } from "@/i18n/languages";

export type Stage =
  | "language_detect"
  | "language_confirm"
  | "form_language"
  | "form_select"
  | "asking"
  | "confirming"
  | "review";

export interface Answer {
  user: string;
  form: string;
}

export interface Capabilities {
  stt: boolean;
  tts: boolean;
  llm: boolean;
  /** A card photo can be read to fill the form. */
  cards?: boolean;
}

export type DocumentType = "aadhaar" | "pan" | "driving_licence" | "voter_id" | "passport";

export interface SessionSnapshot {
  id: string;
  stage: Stage;
  lang: Lang | null;
  candidateLang: Lang | null;
  heard: string;
  manualLanguage: boolean;
  formLang: Lang | null;
  formId: string | null;
  progress: { answered: number; total: number; index: number };
  current: { unitId: string; fieldIds: string[]; question: string; help: string | null } | null;
  pending: { heard: string; answers: Record<string, Answer>; fromCard?: boolean } | null;
  /** Document values still waiting for a yes while one box is being changed. */
  card?: Record<string, Answer> | null;
  answers: Record<string, Answer>;
  skipped: string[];
  capabilities: Capabilities;
}

export interface AudioRef {
  url?: string;
  base64?: string;
  mimeType: string;
}

export interface SpeechItem {
  text: string;
  lang: Lang;
  fieldId?: string;
  audio: AudioRef | null;
}

export type Notice = "no_speech" | "not_understood" | "unclear_yes_no" | "correct_it" | "more_digits" | "answered" | "card_unreadable" | "language_unknown" | "form_unavailable";

export interface TurnResult {
  snapshot: SessionSnapshot;
  transcript: string | null;
  speech: SpeechItem[];
  /** Open the microphone once the speech has finished. */
  listen: boolean;
  notice: Notice | null;
}

export type RewindStep = "language" | "form_language" | "form_select";

export interface FormSummary {
  formId: string;
  languages: Lang[];
  titles: Partial<Record<Lang, string>>;
  sectors: Partial<Record<Lang, string>>;
  abouts: Partial<Record<Lang, string>>;
  keywords: string[];
}

export interface PublicField {
  id: string;
  htmlId: string;
  type: string;
  section: string | null;
  label: string;
  help: string | null;
  options: { id: string; label: string }[] | null;
  sensitive: boolean;
  mask: boolean;
}

export interface FormVariant {
  formId: string;
  language: Lang;
  title: string;
  sector: string;
  about: string;
  department: string;
  formNo: string;
  notice: string;
  /** Documents the form can be filled from, the recommended one first. */
  documents: DocumentType[];
  html: string;
  fields: PublicField[];
}

export interface Health {
  status: "ok";
  capabilities: Capabilities;
  forms: number;
}
