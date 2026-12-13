"use client";

/**
 * Step 2, part one: choose the language the form will be written in. The applicant keeps
 * speaking their own language; this decides the form they pick next, the right-hand pane
 * and the download. Say a language name, or tap one.
 */
import { useEffect } from "react";
import { PageLoader } from "@/components/page-loader";
import { AlertIcon } from "@/components/icons";
import { VoiceOrb } from "@/components/voice-orb";
import { useStageGuard } from "@/hooks/use-stage-guard";
import { LANGUAGE_ENGLISH, LANGUAGE_NAMES, LANGUAGES, type Lang } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { useFormsStore } from "@/stores/forms.store";
import { useSessionStore } from "@/stores/session.store";
import { useVoiceStore } from "@/stores/voice.store";

const TEXT: Record<Lang, { eyebrow: string; title: string; hint: string; yours: string; change: string; note: string }> = {
  hi: {
    eyebrow: "चरण 2 / 4 · फ़ॉर्म की भाषा",
    title: "फ़ॉर्म किस भाषा में चाहिए?",
    hint: "वह भाषा बोलिए जिसमें दफ़्तर फ़ॉर्म लेगा, जैसे “हिंदी” या “अंग्रेज़ी”।",
    yours: "आपकी भाषा",
    change: "भाषा बदलें",
    note: "आप अपनी भाषा में बोलेंगे। आपके जवाब चुनी हुई भाषा में लिखे जाएँगे।",
  },
  en: {
    eyebrow: "Step 2 / 4 · Form language",
    title: "Which language should the form be in?",
    hint: "Say the language the office will accept, such as “Hindi” or “English”.",
    yours: "Your language",
    change: "Change language",
    note: "You keep speaking your own language. Your answers are written in the language you choose.",
  },
  gu: {
    eyebrow: "પગલું 2 / 4 · ફોર્મની ભાષા",
    title: "ફોર્મ કઈ ભાષામાં જોઈએ છે?",
    hint: "કચેરી જે ભાષામાં ફોર્મ સ્વીકારશે તે બોલો, જેમ કે “ગુજરાતી” કે “અંગ્રેજી”.",
    yours: "તમારી ભાષા",
    change: "ભાષા બદલો",
    note: "તમે તમારી ભાષામાં બોલશો. તમારા જવાબ પસંદ કરેલી ભાષામાં લખાશે.",
  },
  mr: {
    eyebrow: "पायरी 2 / 4 · फॉर्मची भाषा",
    title: "फॉर्म कोणत्या भाषेत हवा आहे?",
    hint: "कार्यालय जी भाषा स्वीकारेल ती सांगा, जसे “हिंदी” किंवा “इंग्रजी”.",
    yours: "तुमची भाषा",
    change: "भाषा बदला",
    note: "तुम्ही तुमच्या भाषेत बोलत राहाल. तुमची उत्तरे निवडलेल्या भाषेत लिहिली जातील.",
  },
  bn: {
    eyebrow: "ধাপ 2 / 4 · ফর্মের ভাষা",
    title: "ফর্ম কোন ভাষায় চান?",
    hint: "অফিস যে ভাষায় ফর্ম নেবে সেটি বলুন, যেমন “হিন্দি” বা “ইংরেজি”।",
    yours: "আপনার ভাষা",
    change: "ভাষা বদলান",
    note: "আপনি নিজের ভাষাতেই বলতে থাকবেন। আপনার উত্তর বেছে নেওয়া ভাষায় লেখা হবে।",
  },
  kn: {
    eyebrow: "ಹಂತ 2 / 4 · ಫಾರ್ಮ್ ಭಾಷೆ",
    title: "ಫಾರ್ಮ್ ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಬೇಕು?",
    hint: "ಕಚೇರಿ ಸ್ವೀಕರಿಸುವ ಭಾಷೆಯನ್ನು ಹೇಳಿ, ಉದಾಹರಣೆಗೆ “ಹಿಂದಿ” ಅಥವಾ “ಇಂಗ್ಲಿಷ್”.",
    yours: "ನಿಮ್ಮ ಭಾಷೆ",
    change: "ಭಾಷೆ ಬದಲಿಸಿ",
    note: "ನೀವು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲೇ ಮಾತನಾಡುತ್ತೀರಿ. ನಿಮ್ಮ ಉತ್ತರಗಳು ನೀವು ಆರಿಸಿದ ಭಾಷೆಯಲ್ಲಿ ಬರೆಯಲ್ಪಡುತ್ತವೆ.",
  },
};

export function FormLanguagePage() {
  const session = useStageGuard(["form_language"]);
  const capabilities = useSessionStore((state) => state.capabilities);
  const message = useSessionStore((state) => state.message);
  const busy = useSessionStore((state) => state.busy);
  const { chooseFormLanguage, rewind, listen } = useSessionStore.getState();
  const transcript = useVoiceStore((state) => state.transcript);
  const voiceError = useVoiceStore((state) => state.error);
  const supported = useVoiceStore((state) => state.supported);

  // Whichever language is chosen, its list of forms is already here when the next page opens.
  const userLang = session?.lang;
  useEffect(() => {
    if (!userLang) return;
    for (const option of LANGUAGES) void useFormsStore.getState().loadList(userLang, option).catch(() => {});
  }, [userLang]);

  if (!session?.lang) return <PageLoader />;
  const lang = session.lang;
  const ui = STRINGS[lang];
  const t = TEXT[lang];
  const voiceReady = capabilities.stt && supported !== false;
  const shown = (voiceError ? (ui.micErrors[voiceError] ?? ui.micErrors.unknown) : null) ?? message;

  return (
    <div>

      <main className="mx-auto flex min-h-[calc(100dvh-4.25rem)] max-w-3xl flex-col items-center justify-center gap-y-6 px-5 py-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <p lang={lang} className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo">{t.eyebrow}</p>
          <h1 lang={lang} className="font-display text-4xl leading-[1.15] sm:text-5xl">{t.title}</h1>
          <button
            type="button"
            onClick={() => void rewind("language")}
            className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-night/40 hover:text-night"
          >
            <span lang={lang} className="font-semibold text-night">{LANGUAGE_NAMES[lang]}</span>
            <span aria-hidden="true">·</span>
            <span lang={lang}>{t.change}</span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <VoiceOrb ui={ui} onSpeak={() => void listen()} size="md" row unavailable={!voiceReady} />
          <p lang={lang} className="max-w-md text-sm text-muted">{transcript ? `“${transcript}”` : voiceReady ? t.hint : ""}</p>
          {shown && (
            <p role="alert" className="flex max-w-md items-start gap-2 rounded-2xl border border-saffron/40 bg-saffron-soft px-4 py-2 text-left text-sm">
              <AlertIcon className="mt-0.5 shrink-0 text-saffron" />
              <span lang={lang}>{shown}</span>
            </p>
          )}
        </div>

        <ul className="grid w-full gap-3 sm:grid-cols-3">
          {LANGUAGES.map((option) => (
            <li key={option}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void chooseFormLanguage(option)}
                className="group flex h-full w-full flex-col items-center gap-1 rounded-3xl border border-hairline bg-white px-4 py-6 transition-all hover:-translate-y-1 hover:border-night/30 hover:shadow-[0_24px_50px_-24px_rgba(42,49,153,0.35)] disabled:opacity-60"
              >
                <span lang={option} className="font-display text-3xl">{LANGUAGE_NAMES[option]}</span>
                <span className="text-xs text-muted">{LANGUAGE_ENGLISH[option]}</span>
                <span className="mt-3 flex min-h-6 flex-wrap justify-center gap-1.5">
                  {option === lang && (
                    <span lang={lang} className="rounded-full border border-hairline px-2.5 py-0.5 text-[0.7rem] font-medium text-muted">{t.yours}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p lang={lang} className="max-w-md text-sm text-muted">{t.note}</p>
      </main>
    </div>
  );
}
