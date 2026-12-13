"use client";

/**
 * The filling screen. By default one form, in the applicant's language. A toggle switches to
 * side by side: that form on the left, the same form in the institution's language (as it
 * will be printed) on the right. The question being asked is highlighted on both, and an
 * answer appears on both once it is confirmed.
 */
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageLoader } from "@/components/page-loader";
import { AlertIcon, CheckIcon, PauseIcon, PlayIcon, PrintIcon } from "@/components/icons";
import { VoiceOrb } from "@/components/voice-orb";
import { useStageGuard } from "@/hooks/use-stage-guard";
import { FILL_STRINGS } from "@/i18n/fill-strings";
import { LANGUAGE_NAMES, type Lang } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { toApiError } from "@/lib/api/client";
import type { FormVariant } from "@/lib/api/types";
import { useFormsStore } from "@/stores/forms.store";
import { useSessionStore } from "@/stores/session.store";
import { useVoiceStore } from "@/stores/voice.store";
import { CardUpload } from "./card-upload";
import { FormHtml } from "./form-html";
import { printDocument } from "./print-document";
import { useSyncedScroll } from "./synced-scroll";

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "left" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"} />
    </svg>
  );
}

/** The typed way to answer, for when the microphone does not work or is not wanted. */
function TypedAnswer({ lang, ui, disabled, onSubmit }: { lang: Lang; ui: (typeof FILL_STRINGS)[Lang]; disabled: boolean; onSubmit(text: string): void }) {
  const [typed, setTyped] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (typed.trim()) onSubmit(typed.trim());
      }}
    >
      <div className="flex gap-2">
        <input
          lang={lang}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={ui.typeHere}
          aria-label={ui.typeHere}
          disabled={disabled}
          className="h-11 min-w-0 flex-1 rounded-xl border border-hairline bg-canvas px-3 text-base outline-none focus:border-indigo focus:bg-white disabled:opacity-50"
        />
        <button type="submit" disabled={disabled || !typed.trim()} className="h-11 rounded-xl bg-night px-4 text-sm font-semibold text-white disabled:opacity-40">
          <span lang={lang}>{ui.send}</span>
        </button>
      </div>
    </form>
  );
}

export function FillPage() {
  const router = useRouter();
  const params = useParams<{ formId: string }>();
  const session = useStageGuard(["asking", "confirming", "review"]);
  const { answerText, confirmAnswer, readCard, skip, goto, rewind, listen, pause, resume } = useSessionStore.getState();
  const busy = useSessionStore((state) => state.busy);
  const message = useSessionStore((state) => state.message);
  const reply = useSessionStore((state) => state.reply);
  const paused = useSessionStore((state) => state.paused);
  const capabilities = useSessionStore((state) => state.capabilities);
  const transcript = useVoiceStore((state) => state.transcript);
  const voiceStatus = useVoiceStore((state) => state.status);
  const voiceError = useVoiceStore((state) => state.error);
  const supported = useVoiceStore((state) => state.supported);
  const variants = useFormsStore((state) => state.variants);
  const sheetCss = useFormsStore((state) => state.sheetCss);

  // Both copies of the form side by side by default; one form is a choice.
  const [view, setView] = useState<"single" | "split">("split");
  // Side by side, scrolling one copy of the form scrolls the other to the same field.
  const paneRef = useSyncedScroll(view === "split");
  const [pane, setPane] = useState<"user" | "form">("user");
  const [printing, setPrinting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const formId = session?.formId;
  const lang = session?.lang;
  const formLang = session?.formLang;

  // The URL names a form; the session is the truth. If they disagree, follow the session.
  useEffect(() => {
    if (formId && params.formId !== formId) router.replace(`/fill/${formId}`);
  }, [formId, params.formId, router]);

  // The form's HTML in both languages, and its stylesheet.
  useEffect(() => {
    if (!formId || !lang || !formLang) return;
    const forms = useFormsStore.getState();
    Promise.all([forms.loadVariant(formId, lang), forms.loadVariant(formId, formLang), forms.loadStyles()]).catch((error) =>
      setLoadError(toApiError(error).message),
    );
  }, [formId, lang, formLang]);

  const questionKey = session?.current?.unitId ?? session?.stage;

  const userVariant: FormVariant | undefined = formId && lang ? variants[`${formId}:${lang}`] : undefined;
  const formVariant: FormVariant | undefined = formId && formLang ? variants[`${formId}:${formLang}`] : undefined;
  const pendingAnswers = session?.pending?.answers ?? null;
  const activeIds = session?.current?.fieldIds;
  const active = useMemo(() => activeIds ?? [], [activeIds]);

  if (!session || !lang || !formLang || (!loadError && (!userVariant || !formVariant || sheetCss === null))) return <PageLoader />;
  const ui = FILL_STRINGS[lang];
  const strings = STRINGS[lang];
  const split = view === "split";
  const review = session.stage === "review";
  // One box is being changed while the rest of the document waits for its yes.
  const editingCard = !!session.card;
  const checkingCard = session.stage === "confirming" && !!session.pending?.fromCard;
  const confirming = session.stage === "confirming" && !!session.pending;
  const { answered, total, index } = session.progress;
  const voiceReady = capabilities.stt && supported !== false;
  const micError = voiceError ? (strings.micErrors[voiceError] ?? strings.micErrors.unknown) : null;

  const panes = [
    { id: "user" as const, tag: ui.yourLanguage, language: lang as Lang, variant: userVariant, sub: null as string | null },
    { id: "form" as const, tag: ui.officialForm, language: formLang as Lang, variant: formVariant, sub: ui.printedIn(LANGUAGE_NAMES[formLang]) },
  ];

  async function print() {
    if (!session) return;
    setPrinting(true);
    try {
      await printDocument(session.id);
    } finally {
      setPrinting(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-4.25rem)] flex-col">
      <style>{sheetCss ?? ""}</style>

      {/* Change form on the left, one form or both side by side in the middle */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-3">
        <div>
          <button
            type="button"
            onClick={() => void rewind("form_select")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white pl-2.5 pr-3.5 text-sm font-medium text-muted transition-colors hover:border-night/30 hover:text-night"
          >
            <Chevron dir="left" />
            <span lang={lang}>{ui.changeForm}</span>
          </button>
        </div>
        <div role="group" aria-label={`${ui.viewSingle} / ${ui.viewSplit}`} className="inline-flex rounded-full border border-hairline bg-white p-1 text-sm font-medium">
          {(["single", "split"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
              className={`rounded-full px-4 py-1.5 transition-colors ${view === mode ? "bg-night text-white" : "text-muted hover:text-night"}`}
            >
              <span lang={lang}>{mode === "single" ? ui.viewSingle : ui.viewSplit}</span>
            </button>
          ))}
        </div>
        <div className="justify-self-end">
          {capabilities.cards && userVariant && <CardUpload lang={lang} ui={ui.card} documents={userVariant.documents} disabled={busy} onPhotos={(photos) => void readCard(photos)} />}
        </div>
      </div>

      {/* Side by side on a phone: one pane at a time */}
      {split && (
        <div className="flex gap-2 px-4 pt-3 md:hidden" role="tablist">
          {panes.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={pane === p.id}
              onClick={() => setPane(p.id)}
              className={`flex-1 rounded-full border px-3 py-2 text-sm font-medium ${pane === p.id ? "border-night bg-night text-white" : "border-hairline bg-white text-muted"}`}
            >
              {p.tag}
            </button>
          ))}
        </div>
      )}

      <main className={`grid min-h-0 flex-1 gap-4 px-4 pt-4 ${split ? "md:grid-cols-2" : "mx-auto w-full max-w-3xl"}`}>
        {loadError && (
          <p role="alert" className="col-span-full self-start rounded-2xl border border-brick/30 bg-brick-soft px-4 py-3 text-sm text-brick-deep">
            {loadError}
          </p>
        )}
        {panes.map((p) => (
          <section
            key={p.id}
            aria-label={p.tag}
            className={`min-h-0 flex-col ${split ? `${pane === p.id ? "flex" : "hidden"} md:flex` : p.id === "user" ? "flex" : "hidden"}`}
          >
            <div className={`mb-2 items-center justify-between px-1 ${split ? "hidden md:flex" : "flex"}`}>
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span className={`h-2 w-2 rounded-full ${p.id === "user" ? "bg-indigo" : "bg-saffron"}`} />
                {p.tag}
                <span lang={p.language} className="font-normal text-muted">· {LANGUAGE_NAMES[p.language]}</span>
              </p>
              {split && p.sub && <p lang={lang} className="text-xs text-muted">{p.sub}</p>}
              {!split && lang !== formLang && <p lang={lang} className="text-xs text-muted">{ui.printedIn(LANGUAGE_NAMES[formLang])}</p>}
            </div>
            <div ref={paneRef(p.id)} className="min-h-0 flex-1 overflow-y-auto rounded-3xl border border-hairline bg-night/[0.035] p-3 sm:p-4">
              {p.variant ? (
                <FormHtml
                  html={p.variant.html}
                  fields={p.variant.fields}
                  answers={session.answers}
                  pending={pendingAnswers}
                  held={session.card}
                  active={active}
                  pane={p.id}
                  lang={p.language}
                  onField={(fieldId) => void goto({ fieldId })}
                />
              ) : (
                <div className="grid h-48 place-items-center text-sm text-muted">…</div>
              )}
            </div>
          </section>
        ))}
      </main>

      {/* The conversation bar */}
      <footer className="px-4 pb-4 pt-3">
        <div className="mx-auto grid max-w-6xl items-center gap-x-8 gap-y-3 rounded-[1.75rem] border border-hairline bg-white px-5 py-4 shadow-[0_-10px_40px_-24px_rgba(42,49,153,0.35)] md:min-h-[13.5rem] md:grid-cols-[1.25fr_18rem_1fr]">
          {/* Question */}
          <div className="min-w-0">
            <div className="flex items-center gap-3 text-xs font-medium text-muted">
              <span lang={lang} className="whitespace-nowrap">{ui.questionOf(Math.min(answered + 1, Math.max(total, 1)), total)}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline" role="progressbar" aria-valuenow={answered} aria-valuemax={total}>
                <span className="block h-full rounded-full bg-indigo transition-all duration-500" style={{ width: `${total ? (answered / total) * 100 : 0}%` }} />
              </span>
            </div>
            <p lang={lang} className="mt-2 font-display text-2xl leading-snug">{review ? ui.allDone : checkingCard ? ui.card.check : session.current?.question}</p>
            <p lang={lang} className="mt-1 min-h-5 text-sm text-muted">
              {review
                ? ui.allDoneHint
                : checkingCard
                  ? ui.card.fix
                  : editingCard && voiceStatus !== "listening"
                  ? ui.card.kept
                  : voiceStatus === "listening"
                  ? transcript
                    ? `“${transcript}”`
                    : ui.listening
                  : (session.current?.help ?? ui.tapToEdit)}
            </p>
          </div>

          {/* Mic */}
          <div className={review ? "hidden md:invisible md:block" : "relative"}>
            <VoiceOrb ui={strings} onSpeak={() => void (paused ? resume() : listen())} size="md" unavailable={!voiceReady} pausedLabel={paused ? ui.paused : undefined} />
            {!review && (
              <button
                type="button"
                onClick={() => (paused ? void resume() : pause())}
                aria-label={paused ? ui.resume : ui.pause}
                className={`absolute right-0 top-0 md:-right-5 inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors ${
                  paused ? "border-indigo bg-indigo text-white hover:bg-indigo-deep" : "border-hairline bg-white text-night hover:border-night/30"
                }`}
              >
                {paused ? <PlayIcon /> : <PauseIcon />}
                <span lang={lang}>{paused ? ui.resume : ui.pause}</span>
              </button>
            )}
          </div>

          {/* Answer area */}
          <div className="min-w-0">
            {review ? (
              <button
                type="button"
                onClick={() => void print()}
                disabled={printing}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-night text-base font-semibold text-white shadow-lg transition-colors hover:bg-night-soft disabled:opacity-60"
              >
                <PrintIcon /> <span lang={lang}>{ui.download}</span>
              </button>
            ) : confirming && session.pending ? (
              <div>
                {!checkingCard && (
                  <p lang={lang} className="text-sm text-muted">
                    {ui.heard}: <span className="font-medium text-night">“{session.pending.heard}”</span>
                  </p>
                )}
                <p lang={lang} className="mt-0.5 text-base font-semibold">{ui.confirmQuestion}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={() => void confirmAnswer("yes")} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-night font-semibold text-white hover:bg-night-soft disabled:opacity-60">
                    <CheckIcon strokeWidth="3" /> <span lang={lang}>{ui.yes}</span>
                  </button>
                  <button type="button" disabled={busy} onClick={() => void confirmAnswer("no")} className="h-11 rounded-xl border border-hairline font-semibold hover:border-night/40 disabled:opacity-60">
                    <span lang={lang}>{ui.no}</span>
                  </button>
                </div>
              </div>
            ) : (
              // Keyed by question, so each question starts with an empty box.
              <TypedAnswer key={questionKey} lang={lang} ui={ui} disabled={busy || voiceStatus === "listening"} onSubmit={(text) => void answerText(text)} />
            )}

            {reply && (
              <p role="status" lang={lang} className="mt-2 rounded-xl bg-indigo/10 px-3 py-2 text-sm text-night">
                {reply}
              </p>
            )}

            {(message || micError) && (
              <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-brick-deep">
                <AlertIcon className="mt-0.5 shrink-0" />
                <span lang={lang}>{micError ?? message}</span>
              </p>
            )}

            <div className="mt-3 flex items-center justify-between gap-2 text-sm">
              {/* Move between questions */}
              <div role="group" aria-label={ui.questionOf(index + 1, total)} className="inline-flex divide-x divide-hairline overflow-hidden rounded-full border border-hairline bg-white">
                <button
                  type="button"
                  disabled={busy || (index === 0 && !review)}
                  onClick={() => void goto({ previous: true })}
                  className="inline-flex h-9 items-center gap-1 pl-2.5 pr-3.5 font-medium text-night transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-white"
                >
                  <Chevron dir="left" />
                  <span lang={lang}>{ui.back}</span>
                </button>
                <button
                  type="button"
                  disabled={busy || review || checkingCard}
                  onClick={() => void skip()}
                  className="inline-flex h-9 items-center gap-1 pl-3.5 pr-2.5 font-medium text-night transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:text-muted/50 disabled:hover:bg-white"
                >
                  <span lang={lang}>{ui.skip}</span>
                  <Chevron dir="right" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
