/**
 * The interview as a pure state machine: ask -> confirm -> next field -> review.
 * The one rule that matters: only a "confirm" event writes into `answers`.
 */
import type { FieldDefinition, FormDefinition } from "./form-schema";

export const FAILURES_BEFORE_SKIP = 3;

export type AnswerSource = "spoken" | "typed";

export type Answer =
  | { status: "confirmed"; formValue: string; userValue: string; source: AnswerSource }
  | { status: "skipped" };

/** An understood answer waiting for the applicant to say yes or no. */
export interface Candidate {
  heard: string;
  formValue: string;
  userValue: string;
  source: AnswerSource;
}

export interface InterviewState {
  phase: "asking" | "confirming" | "review";
  index: number;
  candidate: Candidate | null;
  /** Answers that could not be understood or were rejected, for the current question. */
  failures: number;
  /** Set while correcting a field from the review screen. */
  editing: boolean;
  answers: Partial<Record<string, Answer>>;
}

export type InterviewEvent =
  | { type: "understood"; candidate: Candidate }
  | { type: "not-understood" }
  | { type: "confirm" }
  | { type: "reject" }
  | { type: "skip" }
  | { type: "edit"; fieldId: string };

const freshQuestion = { phase: "asking", candidate: null, failures: 0 } as const;

export function startInterview(): InterviewState {
  return { ...freshQuestion, index: 0, editing: false, answers: {} };
}

export function currentField(form: FormDefinition, state: InterviewState): FieldDefinition {
  return form.fields[state.index];
}

/** Saves the outcome for this field, then moves on or returns to review. */
function advance(form: FormDefinition, state: InterviewState, answer: Answer | null): InterviewState {
  const field = currentField(form, state);
  const answers = answer ? { ...state.answers, [field.id]: answer } : state.answers;
  const isLast = state.index === form.fields.length - 1;
  if (state.editing || isLast) {
    return { ...state, ...freshQuestion, answers, phase: "review", editing: false };
  }
  return { ...state, ...freshQuestion, answers, index: state.index + 1 };
}

export function reduce(form: FormDefinition, state: InterviewState, event: InterviewEvent): InterviewState {
  switch (event.type) {
    case "understood":
      if (state.phase !== "asking") return state;
      return { ...state, phase: "confirming", candidate: event.candidate };

    case "not-understood":
      if (state.phase !== "asking") return state;
      return { ...state, failures: state.failures + 1 };

    case "confirm": {
      const { candidate } = state;
      if (state.phase !== "confirming" || !candidate) return state;
      const { formValue, userValue, source } = candidate;
      return advance(form, state, { status: "confirmed", formValue, userValue, source });
    }

    case "reject":
      if (state.phase !== "confirming") return state;
      return { ...state, phase: "asking", candidate: null, failures: state.failures + 1 };

    case "skip":
      if (state.phase !== "asking" || state.failures < FAILURES_BEFORE_SKIP) return state;
      // While correcting, skipping keeps whatever was there before.
      return advance(form, state, state.editing ? null : { status: "skipped" });

    case "edit": {
      const index = form.fields.findIndex((field) => field.id === event.fieldId);
      if (state.phase !== "review" || index < 0) return state;
      return { ...state, ...freshQuestion, index, editing: true };
    }
  }
}

export function missingFields(form: FormDefinition, state: InterviewState): FieldDefinition[] {
  return form.fields.filter((field) => state.answers[field.id]?.status !== "confirmed");
}
