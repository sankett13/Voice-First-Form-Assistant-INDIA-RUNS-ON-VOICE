"use client";

/** The applicant's side: one question at a time, in their own language. */
import type { ReactNode } from "react";
import type { FormDefinition } from "@/engine/form-schema";
import {
  FAILURES_BEFORE_SKIP,
  type InterviewEvent,
  type InterviewState,
} from "@/engine/interview";
import type { Lang } from "@/i18n/languages";
import type { Strings } from "@/i18n/strings";
import { CheckIcon, PrintIcon } from "./icons";

interface InterviewPanelProps {
  form: FormDefinition;
  state: InterviewState;
  lang: Lang;
  ui: Strings;
  prompt: string;
  mic: ReactNode;
  onEvent(event: InterviewEvent): void;
  onPrint(): void;
}

/** One segment per question: done, current, or still to come. */
function Progress({ form, state, ui }: Pick<InterviewPanelProps, "form" | "state" | "ui">) {
  const total = form.fields.length;
  const current = state.phase === "review" ? total : state.index + 1;
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-label={state.phase === "review" ? ui.review : ui.questionOf(current, total)}
      className="flex gap-1.5"
    >
      {form.fields.map((field, index) => {
        const done = state.phase === "review" || index < state.index;
        const here = state.phase !== "review" && index === state.index;
        return (
          <span
            key={field.id}
            className={`h-2 flex-1 rounded-full ${done ? "bg-navy" : here ? "bg-saffron" : "bg-rule"}`}
          />
        );
      })}
    </div>
  );
}

export function InterviewPanel({ form, state, lang, ui, prompt, mic, onEvent, onPrint }: InterviewPanelProps) {
  const { candidate, phase } = state;
  const sameLanguage = form.language === lang;

  return (
    <div className="space-y-6">
      <Progress form={form} state={state} ui={ui} />

      <section className="border-t-4 border-ink bg-sheet px-5 py-5 shadow-[0_1px_0_var(--color-rule)]">
        <p className="label">
          {phase === "review" ? ui.review : ui.questionOf(state.index + 1, form.fields.length)}
        </p>
        <p lang={lang} aria-live="polite" className="mt-2 text-2xl font-bold leading-snug md:text-[1.7rem]">
          {prompt}
        </p>
      </section>

      {phase === "confirming" && candidate && (
        <section className="border-2 border-leaf bg-sheet p-5" aria-label={ui.confirmQuestion}>
          <dl className="space-y-3">
            <div>
              <dt className="label">{ui.heard}</dt>
              <dd lang={lang} className="text-ink-soft">
                “{candidate.heard}”{candidate.source === "typed" && ` · ${ui.typed}`}
              </dd>
            </div>
            <div>
              <dt className="label">{ui.understood}</dt>
              <dd lang={lang} className="text-2xl font-bold">{candidate.userValue}</dd>
            </div>
            {!sameLanguage && (
              <div>
                <dt className="label">{ui.originalForm}</dt>
                <dd lang={form.language} className="text-xl font-semibold text-navy">{candidate.formValue}</dd>
              </div>
            )}
          </dl>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" className="btn btn-yes" onClick={() => onEvent({ type: "confirm" })}>
              <CheckIcon />
              {ui.yes}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => onEvent({ type: "reject" })}>
              {ui.no}
            </button>
          </div>
        </section>
      )}

      {phase !== "review" && mic}

      {phase === "asking" && state.failures >= FAILURES_BEFORE_SKIP && (
        <button type="button" className="btn btn-danger w-full" onClick={() => onEvent({ type: "skip" })}>
          {state.editing ? ui.keepPrevious : ui.skip}
        </button>
      )}

      {phase === "review" && (
        <>
          <button type="button" className="btn btn-primary w-full" onClick={onPrint}>
            <PrintIcon />
            {ui.print}
          </button>
          <p className="text-base text-ink-soft">{ui.notSubmitted}</p>
          <ul className="divide-y divide-rule border-y border-rule bg-sheet">
            {form.fields.map((item) => {
              const answer = state.answers[item.id];
              return (
                <li key={item.id} className="flex items-center justify-between gap-4 px-3 py-3">
                  <div className="min-w-0">
                    <p lang={lang} className="label normal-case tracking-normal">{item.label[lang]}</p>
                    {answer?.status === "confirmed" ? (
                      <p lang={lang} className="text-lg font-semibold">
                        {answer.userValue}
                        {answer.source === "typed" && <span className="ml-2 text-sm font-normal text-ink-soft">{ui.typed}</span>}
                      </p>
                    ) : (
                      <p className="text-lg font-semibold text-brick">{ui.incomplete}</p>
                    )}
                  </div>
                  <button type="button" className="btn btn-outline min-h-11 shrink-0 px-4 py-2 text-base" onClick={() => onEvent({ type: "edit", fieldId: item.id })}>
                    {ui.change}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
