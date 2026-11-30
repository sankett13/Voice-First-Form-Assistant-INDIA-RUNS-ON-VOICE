"use client";

/** One version of the form. "original" is in the form's language, "translated" in the applicant's. */
import { useEffect, useRef } from "react";
import type { FormDefinition } from "@/engine/form-schema";
import { currentField, missingFields, type InterviewState } from "@/engine/interview";
import type { Lang } from "@/i18n/languages";
import type { Strings } from "@/i18n/strings";

const SIGNATURE: Record<Lang, { date: string; signature: string; incomplete: string }> = {
  hi: { date: "तारीख", signature: "आवेदक के हस्ताक्षर", incomplete: "अधूरा" },
  en: { date: "Date", signature: "Applicant's signature", incomplete: "Incomplete" },
  gu: { date: "તારીખ", signature: "અરજદારની સહી", incomplete: "અધૂરું" },
};

interface FormPreviewProps {
  form: FormDefinition;
  state: InterviewState;
  /** The applicant's language. */
  lang: Lang;
  ui: Strings;
  view: "original" | "translated";
}

export function FormPreview({ form, state, lang, ui, view }: FormPreviewProps) {
  const shownLanguage = view === "original" ? form.language : lang;
  const activeId = state.phase === "review" ? null : currentField(form, state).id;
  const activeRow = useRef<HTMLTableRowElement>(null);
  const incomplete = state.phase === "review" && missingFields(form, state).length > 0;
  const words = SIGNATURE[shownLanguage];

  useEffect(() => {
    activeRow.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeId]);

  return (
    <article
      lang={shownLanguage}
      aria-label={view === "original" ? ui.originalForm : ui.translatedForm}
      className="border border-rule bg-sheet px-5 pb-6 pt-5 shadow-[0_1px_0_var(--color-rule),0_10px_24px_-18px_rgba(28,27,23,0.45)] sm:px-7 print:border-0 print:p-0 print:shadow-none"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-xl font-bold leading-snug">{form.title[shownLanguage]}</h2>
        <p
          className="shrink-0 -rotate-2 border-2 border-brick px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-brick"
          lang="en"
        >
          Sample
        </p>
      </div>
      <p className="mt-1 text-sm text-ink-soft">{form.notice[shownLanguage]}</p>
      {incomplete && <p className="mt-2 font-bold text-brick">{words.incomplete}</p>}

      <table className="mt-5 w-full border-collapse border-y-2 border-ink">
        <tbody>
          {form.fields.map((field, index) => {
            const answer = state.answers[field.id];
            const active = field.id === activeId;
            return (
              <tr
                key={field.id}
                ref={active ? activeRow : null}
                aria-current={active ? "step" : undefined}
                className={`border-b border-rule last:border-b-0 ${active ? "bg-saffron-soft print:bg-transparent" : ""}`}
              >
                <th
                  scope="row"
                  className={`w-[42%] border-l-4 px-3 py-3 text-left align-top text-base font-semibold ${
                    active ? "border-saffron print:border-transparent" : "border-transparent"
                  }`}
                >
                  <span className="mr-1 tabular-nums text-ink-soft">{index + 1}.</span>
                  {field.label[shownLanguage]}
                </th>
                <td className="px-3 py-3 align-top text-lg">
                  {answer?.status === "confirmed" && (
                    <span className="font-semibold text-navy print:text-ink">
                      {view === "original" ? answer.formValue : answer.userValue}
                    </span>
                  )}
                  {answer?.status === "skipped" && <span className="text-base font-semibold text-brick">{words.incomplete}</span>}
                  {active && (
                    <span lang={lang} className="text-sm font-semibold text-ink-soft print:hidden">
                      {state.phase === "confirming" ? ui.waitingForYes : ui.answerGoesHere}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-12 grid grid-cols-2 gap-8 text-sm text-ink-soft">
        <p className="border-t border-ink pt-1">{words.date}</p>
        <p className="border-t border-ink pt-1">{words.signature}</p>
      </div>
    </article>
  );
}
