"use client";

/**
 * Step 1: find the applicant's language. Say its name, or tap it. Anything else that is said
 * is used to guess the language, which is then confirmed by voice or by tapping. Everything fits one screen:
 * the prompt, the mic and the language choices, with no scrolling.
 */
import type { ReactNode } from "react";
import { PageLoader } from "@/components/page-loader";
import { AlertIcon, CheckIcon } from "@/components/icons";
import { EntryMic } from "@/features/entry/entry-mic";
import { useStageGuard } from "@/hooks/use-stage-guard";
import { LANGUAGE_ENGLISH, LANGUAGE_NAMES, LANGUAGES, type Lang } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { useSessionStore } from "@/stores/session.store";
import { useVoiceStore } from "@/stores/voice.store";

/** "Say your language" in each language, so anyone can tell what is being asked. */
const SAY_YOUR_LANGUAGE: [Lang, string][] = [
  ["hi", "अपनी भाषा का नाम बोलिए।"],
  ["en", "Say your language."],
  ["gu", "તમારી ભાષાનું નામ બોલો."],
  ["mr", "तुमच्या भाषेचे नाव सांगा."],
  ["bn", "আপনার ভাষার নাম বলুন।"],
  ["kn", "ನಿಮ್ಮ ಭಾಷೆಯ ಹೆಸರು ಹೇಳಿ."],
];

/** The same cards as the form-language page, three to a row, so both steps look alike. */
function LanguagePills({ onPick, selected, tag, disabled }: { onPick(lang: Lang): void; selected?: Lang | null; tag?: string; disabled?: boolean }) {
  return (
    <ul className="grid w-full gap-3 sm:grid-cols-3">
      {LANGUAGES.map((lang) => {
        const on = selected === lang;
        return (
          <li key={lang}>
            <button
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => onPick(lang)}
              className={`group flex h-full w-full flex-col items-center gap-1 rounded-3xl border px-4 py-6 transition-all hover:-translate-y-1 disabled:opacity-60 ${
                on
                  ? "border-night bg-night text-white shadow-lg"
                  : "border-hairline bg-white hover:border-night/30 hover:shadow-[0_24px_50px_-24px_rgba(42,49,153,0.35)]"
              }`}
            >
              <span lang={lang} className="font-display text-3xl">{LANGUAGE_NAMES[lang]}</span>
              <span className={`text-xs ${on ? "text-white/70" : "text-muted"}`}>{LANGUAGE_ENGLISH[lang]}</span>
              <span className="mt-3 flex min-h-6 flex-wrap justify-center gap-1.5">
                {on && tag && <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[0.7rem] font-medium text-white">{tag}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Notice({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "error" }) {
  return (
    <p
      role="alert"
      className={`mx-auto flex max-w-md items-start gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm ${
        tone === "error" ? "border-brick/30 bg-brick-soft text-brick-deep" : "border-saffron/40 bg-saffron-soft text-ink"
      }`}
    >
      <AlertIcon className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function LanguagePage() {
  const session = useStageGuard(["language_detect", "language_confirm"]);
  const capabilities = useSessionStore((state) => state.capabilities);
  const message = useSessionStore((state) => state.message);
  const busy = useSessionStore((state) => state.busy);
  const { listen, setLanguage, confirmLanguage } = useSessionStore.getState();
  const status = useVoiceStore((state) => state.status);
  const transcript = useVoiceStore((state) => state.transcript);
  const voiceError = useVoiceStore((state) => state.error);
  const supported = useVoiceStore((state) => state.supported);
  const finish = useVoiceStore((state) => state.finish);
  const saying = useVoiceStore((state) => state.saying);

  if (!session) return <PageLoader />;

  const confirming = session.stage === "language_confirm";
  const detected: Lang = (confirming && session.candidateLang) || "en";
  const ui = STRINGS[detected];
  const voiceReady = capabilities.stt && supported !== false;
  // The greeting asks in one language after another; the heading follows the one being heard,
  // and shows Hindi, the first one asked, while nothing is playing.
  const [headingLang, heading] = SAY_YOUR_LANGUAGE.find(([lang]) => lang === saying?.lang) ?? SAY_YOUR_LANGUAGE[0];
  const micError = voiceError ? (ui.micErrors[voiceError] ?? ui.micErrors.unknown) : null;
  const onMic = status === "listening" || status === "starting" ? finish : listen;

  return (
    <div>

      <main className="mx-auto flex min-h-[calc(100dvh-4.25rem)] max-w-3xl flex-col items-center justify-center gap-y-[clamp(0.75rem,2.2vh,1.5rem)] px-5 py-[clamp(0.75rem,2.2vh,1.5rem)] text-center">
        {/* What is being asked */}
        {confirming ? (
          <div>
            <p className="text-sm text-muted">
              <span lang={detected}>{ui.heardName}</span>
              {session.heard && (
                <>
                  {" "}
                  <span lang={detected} className="font-medium text-night">“{session.heard}”</span>
                </>
              )}
            </p>
            <h1 lang={detected} className="mt-1 font-display text-5xl leading-[1.1] sm:text-6xl">{LANGUAGE_NAMES[detected]}</h1>
            <p lang={detected} className="mx-auto mt-2 max-w-md text-base leading-relaxed text-night/80">{ui.languageIs}</p>
            <p className="mt-1 text-sm text-muted">
              We think you speak <span className="font-medium text-indigo">{LANGUAGE_ENGLISH[detected]}</span>. Say <b className="font-medium text-night">“yes”</b>,{" "}
              <b className="font-medium text-night">“no”</b> or a language’s name.
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo">Step 1 / 4 · Your language</p>
            <h1 lang={voiceReady ? headingLang : "en"} className="mt-2 font-display text-4xl leading-[1.15] sm:text-5xl">
              {voiceReady ? heading : "Pick your language."}
            </h1>
            {voiceReady ? (
              <p className="mt-2 text-base text-muted">
                {SAY_YOUR_LANGUAGE.filter(([lang]) => lang !== headingLang).map(([lang, text], index) => (
                  <span key={lang}>
                    {index > 0 && <span className="text-hairline"> · </span>}
                    <span lang={lang}>{text}</span>
                  </span>
                ))}
              </p>
            ) : (
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                Voice input needs a speech-to-text key, which is not set on this server. Until it is, pick your language below.
              </p>
            )}
          </div>
        )}

        {confirming ? (
          // Yes and No sit either side of the mic, level with its centre.
          <div className="grid w-full max-w-xl grid-cols-[1fr_auto_1fr] items-start gap-5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void confirmLanguage("yes")}
              className="mt-5 flex h-14 items-center justify-center rounded-2xl bg-night text-white shadow-lg transition-all hover:-translate-y-0.5 hover:bg-night-soft disabled:opacity-60"
            >
              <span lang={detected} className="flex items-center gap-2 text-lg font-semibold">
                <CheckIcon strokeWidth="3" /> {ui.yes}
              </span>
            </button>
            <EntryMic mode="live" size="md" ui={ui} unavailable={!voiceReady} onPress={() => void onMic()} />
            <button
              type="button"
              disabled={busy}
              onClick={() => void confirmLanguage("no")}
              className="mt-5 flex h-14 items-center justify-center rounded-2xl border border-hairline bg-white text-lg font-semibold transition-all hover:-translate-y-0.5 hover:border-night/40 disabled:opacity-60"
            >
              <span lang={detected}>{ui.no}</span>
            </button>
          </div>
        ) : (
          <EntryMic mode="live" size="md" ui={ui} unavailable={!voiceReady} onPress={() => void onMic()} />
        )}

        {/* What was heard, and anything that went wrong */}
        {(transcript || message || micError) && (
          <div className="space-y-2">
            {transcript && voiceReady && <blockquote className="font-display text-xl italic text-night">“{transcript}”</blockquote>}
            {message && <Notice>{message}</Notice>}
            {micError && <Notice tone="error">{micError}</Notice>}
          </div>
        )}

        {/* The answer: yes or no, or a language */}
        <div className="w-full">
          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted">
              {confirming ? "Or choose a different language" : voiceReady ? "Or tap your language" : "Your language"}
            </p>
            <LanguagePills onPick={(lang) => void setLanguage(lang)} selected={confirming ? session.candidateLang : null} tag="Detected" disabled={busy} />
            {!confirming && voiceReady && (
              <p className="mt-3 text-sm text-muted">
                Say a language, for example <b className="font-medium text-night">“Hindi”</b>, <b className="font-medium text-night">“Marathi”</b> or{" "}
                <b className="font-medium text-night">“Kannada”</b>.
              </p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
