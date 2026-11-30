"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FormDefinition } from "@/engine/form-schema";
import {
  currentField,
  FAILURES_BEFORE_SKIP,
  reduce,
  startInterview,
  type AnswerSource,
  type InterviewEvent,
  type InterviewState,
} from "@/engine/interview";
import { extractTyped } from "@/engine/extract-typed";
import { checkExtraction, type Extraction } from "@/engine/validate";
import { parseYesNo } from "@/engine/yes-no";
import { FORMS } from "@/forms";
import { LANGUAGE_NAMES, LANGUAGES, type Lang } from "@/i18n/languages";
import { promptText, STRINGS } from "@/i18n/strings";
import { extractAnswer } from "@/llm/extract";
import type { Clip } from "@/speech/audio-player";
import { LanguageTiles, Steps, Wordmark } from "./chrome";
import { FormPreview } from "./form-preview";
import { CheckIcon } from "./icons";
import { InterviewPanel } from "./interview-panel";
import { KeyWarning } from "./key-warning";
import { Landing } from "./landing";
import { MicPanel } from "./mic-panel";
import { useVoice } from "./use-voice";

type Stage =
  | { name: "welcome" }
  /** Waiting for the applicant to say their name, so the language can be detected. */
  | { name: "detect"; attempts: number; unclear: boolean }
  | { name: "confirmLang"; detected: Lang; heard: string; attempts: number }
  | { name: "chooseForm"; lang: Lang }
  | { name: "interview"; lang: Lang; form: FormDefinition; state: InterviewState };

/** After a language is rejected this many times, only the buttons are offered. */
const MAX_LANGUAGE_ATTEMPTS = 2;
/** The microphone opens by itself only while that is still likely to help. */
const MAX_UNCLEAR_YES_NO = 3;
/** A short pause after a prompt, so the microphone does not record the prompt itself. */
const MIC_DELAY_MS = 700;

const clip = (lang: Lang, key: string): Clip => ({ lang, key });
const inEveryLanguage = (key: string): Clip[] => LANGUAGES.map((lang) => clip(lang, key));

/** The question being asked, set apart at the top of each step. */
function PromptCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="border-t-4 border-ink bg-sheet px-5 py-5 shadow-[0_1px_0_var(--color-rule)]">
      <p className="label">{label}</p>
      <div className="mt-2 text-2xl font-bold leading-snug">{children}</div>
    </section>
  );
}

export function Assistant() {
  const voice = useVoice();
  const [stage, setStage] = useState<Stage>({ name: "welcome" });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formTab, setFormTab] = useState<"original" | "translated">("original");
  // Speech callbacks arrive later, so they read the latest stage from here.
  const latest = useRef<Stage>(stage);
  const unclearYesNo = useRef(0);
  // False once the server says no speech key is set. The demo then runs on typing.
  const [voiceReady, setVoiceReady] = useState(true);
  const voiceReadyRef = useRef(true);
  const [showKeyWarning, setShowKeyWarning] = useState(false);
  const keyCheck = useRef<Promise<void> | null>(null);

  function checkKey() {
    keyCheck.current ??= fetch("/api/status")
      .then((response) => response.json())
      .then((status: { voice?: boolean }) => {
        voiceReadyRef.current = status.voice !== false;
        setVoiceReady(voiceReadyRef.current);
      })
      // If the check itself fails, keep voice on; its own errors will explain any problem.
      .catch(() => {});
    return keyCheck.current;
  }

  useEffect(() => {
    void checkKey();
  }, []);

  function update(next: Stage) {
    latest.current = next;
    setStage(next);
  }

  /** Opens the microphone for whatever is being asked right now. */
  function openMic() {
    if (!voiceReadyRef.current) return;
    const now = latest.current;
    switch (now.name) {
      case "detect":
        return voice.hear({ lang: "auto", digits: false, onHeard: (text, detected) => heardName(text, detected) });
      case "confirmLang":
        return voice.hear({ lang: now.detected, digits: false, onHeard: (text) => heardLanguageReply(text) });
      case "interview": {
        if (now.state.phase === "review") return;
        const digits = now.state.phase === "asking" && currentField(now.form, now.state).type === "mobile";
        return voice.hear({ lang: now.lang, digits, onHeard: (text) => respond(text, "spoken") });
      }
    }
  }

  /** Plays the clips, then listens. */
  function speakThenListen(clips: Clip[], autoListen = true) {
    const at = latest.current;
    voice.say(
      clips,
      autoListen && voiceReadyRef.current
        ? () =>
            setTimeout(() => {
              // Skip it if the applicant has moved on in the meantime.
              if (latest.current === at) openMic();
            }, MIC_DELAY_MS)
        : undefined,
    );
  }

  // Step 1: detect the language from the applicant's name.
  async function start() {
    // Must run directly from the tap, before waiting for anything.
    voice.prime();
    await checkKey();
    if (!voiceReadyRef.current) setShowKeyWarning(true);
    goDetect(0);
  }

  function goDetect(attempts: number) {
    update({ name: "detect", attempts, unclear: false });
    // Without a key the language cannot be detected, so do not ask for a spoken name.
    if (voiceReadyRef.current) speakThenListen(inEveryLanguage("askName"));
  }

  function heardName(text: string, detected: Lang | null) {
    const now = latest.current;
    if (now.name !== "detect") return;
    if (!detected) return update({ ...now, unclear: true });
    goConfirmLanguage(detected, text, now.attempts);
  }

  function goConfirmLanguage(detected: Lang, heard: string, attempts: number) {
    update({ name: "confirmLang", detected, heard, attempts });
    speakThenListen([clip(detected, "confirmLanguage")]);
  }

  function heardLanguageReply(text: string) {
    const now = latest.current;
    if (now.name !== "confirmLang") return;
    const reply = parseYesNo(text);
    if (reply === "yes") return chooseLanguage(now.detected);
    if (reply === "no") return rejectLanguage();
    // An unclear reply changes nothing: the buttons are on screen.
  }

  function rejectLanguage() {
    const now = latest.current;
    if (now.name !== "confirmLang") return;
    const attempts = now.attempts + 1;
    if (attempts >= MAX_LANGUAGE_ATTEMPTS) {
      voice.stop();
      return update({ name: "detect", attempts, unclear: false });
    }
    goDetect(attempts);
  }

  function chooseLanguage(lang: Lang) {
    voice.stop();
    voice.clearTranscript();
    update({ name: "chooseForm", lang });
    speakThenListen([clip(lang, "chooseForm")], false);
  }

  // Step 2: pick a form. Step 3: ask each question.
  function chooseForm(lang: Lang, form: FormDefinition) {
    voice.clearTranscript();
    setFormTab("original");
    const state = startInterview();
    update({ name: "interview", lang, form, state });
    askQuestion(lang, form, state);
  }

  function askQuestion(lang: Lang, form: FormDefinition, state: InterviewState, autoListen = true) {
    const field = currentField(form, state);
    speakThenListen([clip(lang, `${form.formId}.${field.id}`)], autoListen);
  }

  /** Applies an event, then says whatever the new state calls for. */
  function apply(event: InterviewEvent) {
    const now = latest.current;
    if (now.name !== "interview") return;
    const state = reduce(now.form, now.state, event);
    if (state === now.state) return;
    update({ ...now, state });
    unclearYesNo.current = 0;
    const { lang, form } = now;
    // Say why we are asking again, on screen as well as aloud.
    setNotice(
      event.type === "not-understood"
        ? promptText("notUnderstood", lang)
        : event.type === "reject"
          ? promptText("tryAgain", lang)
          : null,
    );
    // What was heard stays on screen until the applicant moves on to another question.
    if (event.type === "confirm" || event.type === "skip" || event.type === "edit") voice.clearTranscript();

    const tooManyFailures = state.failures >= FAILURES_BEFORE_SKIP;
    // Prompts that ask the applicant to speak are not played when voice is off.
    if (!voiceReadyRef.current && ["understood", "not-understood", "reject"].includes(event.type)) {
      setNotice(
        event.type === "not-understood"
          ? STRINGS[lang].typedNotUnderstood
          : null,
      );
      return tooManyFailures && event.type !== "understood" ? voice.say([clip(lang, "skipHint")]) : voice.stop();
    }
    switch (event.type) {
      case "understood":
        return speakThenListen([clip(lang, "confirmAnswer")]);
      case "not-understood":
        return tooManyFailures
          ? voice.say([clip(lang, "skipHint")])
          : speakThenListen([clip(lang, "notUnderstood")]);
      case "reject":
        return tooManyFailures
          ? voice.say([clip(lang, "skipHint")])
          : speakThenListen([clip(lang, "tryAgain")]);
      default:
        return state.phase === "review"
          ? voice.say([clip(lang, "review")])
          : askQuestion(lang, form, state);
    }
  }

  /** Step 4: the language model reads the answer, and code checks it. */
  async function understand(text: string, source: AnswerSource) {
    const now = latest.current;
    if (now.name !== "interview") return;
    const field = currentField(now.form, now.state);
    setBusy(true);
    setNotice(null);
    const readWithRules = () => extractTyped(field, text, now.lang, now.form.language);
    try {
      let extraction: Extraction;
      if (!voiceReadyRef.current) {
        extraction = readWithRules();
      } else {
        try {
          extraction = await extractAnswer({ language: now.lang, formLanguage: now.form.language, field, answer: text });
        } catch (error) {
          // A typed answer can still be read if the online service is down.
          if (source !== "typed") throw error;
          extraction = readWithRules();
        }
      }
      if (latest.current !== now) return; // The applicant moved on while we waited.
      const checked = checkExtraction(field, extraction, now.lang, now.form.language);
      if (!checked.ok) return apply({ type: "not-understood" });
      apply({
        type: "understood",
        candidate: { heard: text, formValue: checked.formValue, userValue: checked.userValue, source },
      });
    } catch {
      if (latest.current === now) setNotice(STRINGS[now.lang].llmError);
    } finally {
      setBusy(false);
    }
  }

  function respond(text: string, source: AnswerSource) {
    const now = latest.current;
    voice.stop();
    if (now.name === "confirmLang") return heardLanguageReply(text);
    if (now.name !== "interview") return;

    if (now.state.phase === "asking") return void understand(text, source);
    if (now.state.phase === "confirming") {
      const reply = parseYesNo(text);
      if (reply === "yes") return apply({ type: "confirm" });
      if (reply === "no") return apply({ type: "reject" });
      unclearYesNo.current += 1;
      if (!voiceReadyRef.current) return;
      return speakThenListen([clip(now.lang, "confirmAnswer")], unclearYesNo.current < MAX_UNCLEAR_YES_NO);
    }
  }

  function print() {
    voice.stop();
    window.print();
  }

  function restart() {
    voice.stop();
    voice.clearTranscript();
    setNotice(null);
    setShowKeyWarning(false);
    update({ name: "welcome" });
  }

  if (stage.name === "welcome") return <Landing onStart={start} supported={voice.supported} />;

  const lang: Lang = stage.name === "detect" ? "en" : stage.name === "confirmLang" ? stage.detected : stage.lang;
  const ui = STRINGS[lang];
  const interview = stage.name === "interview" ? stage : null;
  const stepLabels = stage.name === "detect" ? STRINGS.en.steps : ui.steps;
  const currentStep =
    stage.name === "detect" || stage.name === "confirmLang"
      ? 0
      : stage.name === "chooseForm"
        ? 1
        : interview?.state.phase === "review"
          ? 3
          : 2;

  const mic = (
    <MicPanel
      voice={voice}
      ui={ui}
      busy={busy}
      notice={notice}
      canType={stage.name === "interview" && (voiceReady || interview?.state.phase === "asking")}
      voiceReady={voiceReady}
      hideTranscript={interview?.state.phase === "confirming"}
      onSpeak={openMic}
      onType={(text) => respond(text, "typed")}
      onReplay={
        interview && interview.state.phase === "asking"
          ? () => askQuestion(interview.lang, interview.form, interview.state, false)
          : undefined
      }
    />
  );

  let prompt = "";
  if (interview) {
    prompt =
      interview.state.phase === "review"
        ? promptText("review", interview.lang)
        : interview.state.phase === "confirming"
          ? voiceReady
            ? promptText("confirmAnswer", interview.lang)
            : ui.confirmQuestion
          : currentField(interview.form, interview.state).question[interview.lang];
  }

  const hasTranslation = interview !== null && interview.form.language !== interview.lang;

  return (
    <div className="min-h-dvh print:min-h-0">
      {showKeyWarning && <KeyWarning onClose={() => setShowKeyWarning(false)} />}

      <header className="border-b border-rule bg-sheet print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <Wordmark size={28} compact />
          <div className="flex items-center gap-4">
            {stage.name !== "detect" && (
              <span lang={lang} className="border border-ink px-2 py-0.5 text-sm font-bold">{LANGUAGE_NAMES[lang]}</span>
            )}
            <button type="button" onClick={restart} className="link-button whitespace-nowrap text-base">
              {ui.restart}
            </button>
          </div>
        </div>
        <Steps labels={stepLabels} current={currentStep} />
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-8 print:max-w-none print:p-0">
        <div className={`grid gap-8 print:block ${interview ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12" : "mx-auto max-w-xl"}`}>
          <section aria-label="Conversation" className="space-y-6 print:hidden">
            {/* The pop-up covers the first step; later screens keep a short reminder. */}
            {!voiceReady && stage.name !== "detect" && (
              <p lang={lang} className="border border-saffron/50 bg-saffron-soft p-3">
                {ui.keyNotSet}
              </p>
            )}

            {stage.name === "detect" && (
              <>
                <PromptCard label={voiceReady ? "Step 1 · Say your name" : "Step 1 · Choose your language"}>
                  {LANGUAGES.map((code) => (
                    <span key={code} lang={code} className="block">
                      {voiceReady ? promptText("askName", code) : STRINGS[code].pickLanguage}
                    </span>
                  ))}
                </PromptCard>
                {stage.unclear && (
                  <p role="alert" className="border border-saffron/50 bg-saffron-soft p-3">
                    We could not tell the language. Please choose it below.
                  </p>
                )}
                {voiceReady && mic}
                <LanguageTiles onPick={chooseLanguage} label={voiceReady ? "Or choose your language" : "Choose your language"} />
              </>
            )}

            {stage.name === "confirmLang" && (
              <>
                <PromptCard label={ui.steps[0]}>
                  <span lang={lang}>{promptText("confirmLanguage", stage.detected)}</span>
                </PromptCard>
                <p lang={lang} className="text-ink-soft">
                  {ui.heardName}: “{stage.heard}”
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" lang={lang} className="btn btn-yes" onClick={() => chooseLanguage(stage.detected)}>
                    <CheckIcon />
                    {ui.yes}
                  </button>
                  <button type="button" lang={lang} className="btn btn-outline" onClick={rejectLanguage}>
                    {ui.no}
                  </button>
                </div>
                {mic}
                <LanguageTiles onPick={chooseLanguage} label={ui.chooseLanguage} selected={stage.detected} />
              </>
            )}

            {stage.name === "chooseForm" && (
              <>
                <PromptCard label={ui.steps[1]}>
                  <span lang={stage.lang}>{promptText("chooseForm", stage.lang)}</span>
                </PromptCard>
                <ul className="space-y-3">
                  {FORMS.map((form, index) => (
                    <li key={form.formId}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-4 border-2 border-ink bg-sheet p-4 text-left transition-colors hover:bg-paper-deep"
                        onClick={() => chooseForm(stage.lang, form)}
                      >
                        <span className="grid h-12 w-12 shrink-0 place-items-center bg-ink text-xl font-extrabold text-sheet" aria-hidden="true">
                          {String.fromCharCode(65 + index)}
                        </span>
                        <span className="min-w-0">
                          <span lang={stage.lang} className="block text-lg font-bold leading-snug">{form.title[stage.lang]}</span>
                          <span className="mt-0.5 block text-sm text-ink-soft">
                            Form written in <span lang={form.language} className="font-semibold">{LANGUAGE_NAMES[form.language]}</span>
                            {form.language === stage.lang && " (same as yours)"}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {interview && (
              <InterviewPanel
                form={interview.form}
                state={interview.state}
                lang={interview.lang}
                ui={ui}
                prompt={prompt}
                mic={mic}
                onEvent={apply}
                onPrint={print}
              />
            )}
          </section>

          {interview && (
            <section aria-label="Forms" className="space-y-4 lg:sticky lg:top-6 lg:self-start print:static print:block">
              {hasTranslation && (
                <div role="tablist" className="grid grid-cols-2 border-2 border-ink print:hidden">
                  {(["original", "translated"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={formTab === tab}
                      onClick={() => setFormTab(tab)}
                      className={`min-h-12 px-3 py-2 text-base font-bold transition-colors ${
                        formTab === tab ? "bg-ink text-sheet" : "bg-sheet hover:bg-paper-deep"
                      }`}
                    >
                      {tab === "original" ? (
                        <>
                          {ui.originalForm}
                          <span className="ml-1 font-normal opacity-80">
                            · <span lang={interview.form.language}>{LANGUAGE_NAMES[interview.form.language]}</span>
                          </span>
                        </>
                      ) : (
                        ui.translationTab
                      )}
                    </button>
                  ))}
                </div>
              )}
              {/* The original always prints, whichever tab is showing. */}
              <div className={!hasTranslation || formTab === "original" ? "" : "hidden print:block"}>
                <FormPreview form={interview.form} state={interview.state} lang={interview.lang} ui={ui} view="original" />
              </div>
              {hasTranslation && (
                <div className={`${formTab === "translated" ? "" : "hidden"} print:hidden`}>
                  <FormPreview form={interview.form} state={interview.state} lang={interview.lang} ui={ui} view="translated" />
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
