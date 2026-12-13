"use client";

/**
 * Step 2, part two: pick a form, written in the language chosen just before. Say its name
 * or its place in the list, or tap a card. The forms come from the backend.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageLoader } from "@/components/page-loader";
import { AlertIcon } from "@/components/icons";
import { VoiceOrb } from "@/components/voice-orb";
import { useStageGuard } from "@/hooks/use-stage-guard";
import { LANGUAGE_NAMES } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { useFormsStore } from "@/stores/forms.store";
import { useSessionStore } from "@/stores/session.store";
import { useVoiceStore } from "@/stores/voice.store";

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

export function FormsPage() {
  const router = useRouter();
  const session = useStageGuard(["form_select"]);
  const capabilities = useSessionStore((state) => state.capabilities);
  const message = useSessionStore((state) => state.message);
  const busy = useSessionStore((state) => state.busy);
  const { selectForm, rewind, listen } = useSessionStore.getState();
  const lists = useFormsStore((state) => state.lists);
  const [listFailed, setListFailed] = useState(false);
  const transcript = useVoiceStore((state) => state.transcript);
  const voiceError = useVoiceStore((state) => state.error);
  const supported = useVoiceStore((state) => state.supported);

  const lang = session?.lang;
  const formLang = session?.formLang;
  useEffect(() => {
    if (lang && formLang) useFormsStore.getState().loadList(lang, formLang).catch(() => setListFailed(true));
  }, [lang, formLang]);

  // Load each listed form in both languages, and the sheet's styles, so the fill page is
  // complete the moment it opens.
  const forms = (lang && formLang && lists[`${lang}:${formLang}`]) || [];
  const formIds = forms.map((form) => form.formId).join(",");
  useEffect(() => {
    if (!lang || !formLang || !formIds) return;
    const store = useFormsStore.getState();
    for (const formId of formIds.split(",")) {
      void store.loadVariant(formId, lang).catch(() => {});
      void store.loadVariant(formId, formLang).catch(() => {});
    }
    void store.loadStyles().catch(() => {});
    for (const formId of formIds.split(",")) router.prefetch(`/fill/${formId}`);
  }, [lang, formLang, formIds, router]);

  // Wait for the list too, so the cards never pop in after the page. A failed load shows the page.
  if (!session || !lang || !formLang || (!lists[`${lang}:${formLang}`] && !listFailed)) return <PageLoader />;
  const ui = STRINGS[lang];
  const voiceReady = capabilities.stt && supported !== false;
  const shown = (voiceError ? (ui.micErrors[voiceError] ?? ui.micErrors.unknown) : null) ?? message;

  return (
    <div>

      <main className="mx-auto flex min-h-[calc(100dvh-4.25rem)] max-w-5xl flex-col items-center justify-center gap-y-6 px-5 py-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <p lang={lang} className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo">{ui.stepForm}</p>
          <h1 lang={lang} className="font-display text-4xl leading-[1.15] sm:text-5xl">{ui.pickForm}</h1>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => void rewind("language")}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-night/40 hover:text-night"
            >
              <span lang={lang} className="font-semibold text-night">{LANGUAGE_NAMES[lang]}</span>
              <span aria-hidden="true">·</span>
              <span lang={lang}>{ui.changeLanguage}</span>
            </button>
            <button
              type="button"
              onClick={() => void rewind("form_language")}
              className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-night/40 hover:text-night"
            >
              <span lang={lang}>{ui.writtenIn(LANGUAGE_NAMES[formLang])}</span>
              <span aria-hidden="true">·</span>
              <span lang={lang}>{ui.change}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <VoiceOrb ui={ui} onSpeak={() => void listen()} size="md" row unavailable={!voiceReady} />
          <p lang={lang} className="text-sm text-muted">{transcript ? `“${transcript}”` : voiceReady ? ui.formVoiceHint : ""}</p>
          {shown && (
            <p role="alert" className="flex max-w-md items-start gap-2 rounded-2xl border border-saffron/40 bg-saffron-soft px-4 py-2 text-left text-sm">
              <AlertIcon className="mt-0.5 shrink-0 text-saffron" />
              <span lang={lang}>{shown}</span>
            </p>
          )}
        </div>

        <ul className="grid w-full gap-4 text-left md:grid-cols-3">
          {forms.map((form, index) => (
            <li key={form.formId}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void selectForm(form.formId)}
                className="group flex h-full w-full flex-col rounded-3xl border border-hairline bg-white p-6 text-left transition-all hover:-translate-y-1 hover:border-night/30 hover:shadow-[0_24px_50px_-24px_rgba(42,49,153,0.35)] disabled:opacity-60"
              >
                <span className="flex items-center justify-between">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-night text-sm font-semibold text-white" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span lang={lang} className="rounded-full bg-indigo-soft px-3 py-1 text-xs font-semibold text-indigo-deep">
                    {form.sectors[lang]}
                  </span>
                </span>
                <span lang={lang} className="mt-8 font-display text-2xl leading-snug">{form.titles[lang]}</span>
                {formLang !== lang && <span lang={formLang} className="mt-1 text-sm text-muted">{form.titles[formLang]}</span>}
                <span lang={lang} className="mb-6 mt-2 text-sm leading-relaxed text-muted">{form.abouts[lang]}</span>
                <span className="mt-auto flex items-center justify-between gap-3 border-t border-hairline pt-4 text-xs text-muted">
                  <span lang={lang}>{form.sectors[lang]}</span>
                  <span className="flex items-center gap-1.5 text-sm font-medium text-indigo">
                    <span lang={lang} className="hidden sm:inline">{ui.fillThis}</span>
                    <span className="transition-transform group-hover:translate-x-1"><Arrow /></span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </main>

    </div>
  );
}
