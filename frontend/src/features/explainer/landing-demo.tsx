"use client";

/**
 * The hero demo. It cycles through one spoken sentence per language, types it out,
 * shows the detected language, and fills the sample form. The sentence stays in the language
 * spoken; the form is written in the language chosen for the page.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Lang } from "@/i18n/languages";
import { LANGUAGE_NAMES, LANGUAGES } from "@/i18n/languages";
import { LANDING_COPY, type ContentLang } from "@/i18n/landing-copy";
import { L, useShownLang } from "./multi-lang";
import { CheckIcon, MicIcon } from "@/components/icons";

/** 'written' is the name as it goes on the form, in each language the page can be read in. */
const SAMPLES: { lang: Lang; say: string; written: Record<ContentLang, string> }[] = [
  {
    lang: "hi",
    say: "मेरा नाम रमेश कुमार है",
    written: { en: "Ramesh Kumar", hi: "रमेश कुमार", gu: "રમેશ કુમાર", mr: "रमेश कुमार", bn: "রমেশ কুমার", kn: "ರಮೇಶ್ ಕುಮಾರ್" },
  },
  {
    lang: "gu",
    say: "મારું નામ હિતેશ પટેલ છે",
    written: { en: "Hitesh Patel", hi: "हितेश पटेल", gu: "હિતેશ પટેલ", mr: "हितेश पटेल", bn: "হিতেশ প্যাটেল", kn: "ಹಿತೇಶ್ ಪಟೇಲ್" },
  },
  {
    lang: "en",
    say: "My name is Anita Sharma",
    written: { en: "Anita Sharma", hi: "अनीता शर्मा", gu: "અનીતા શર્મા", mr: "अनिता शर्मा", bn: "অনিতা শর্মা", kn: "ಅನಿತಾ ಶರ್ಮಾ" },
  },
];

type Phase = "typing" | "detected" | "filled";

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeMotion(notify: () => void) {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

const graphemes = (text: string) => Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);

export function LandingDemo() {
  /** Only for attributes; visible text goes through <L>, so switching language moves nothing. */
  const copy = LANDING_COPY[useShownLang()].demo;
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const [phase, setPhase] = useState<Phase>("typing");
  const still = useSyncExternalStore(subscribeMotion, () => matchMedia(REDUCED).matches, () => false);

  const sample = SAMPLES[index];
  const letters = graphemes(sample.say);
  const shownTyped = still ? letters.length : typed;
  const shownPhase: Phase = still ? "filled" : phase;

  useEffect(() => {
    if (still) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const total = graphemes(SAMPLES[index].say).length;
    const interval = setInterval(() => setTyped((n) => Math.min(n + 1, total)), 55);
    const typingEnd = total * 55 + 150;
    timers.push(setTimeout(() => clearInterval(interval), typingEnd));
    timers.push(setTimeout(() => setPhase("detected"), typingEnd + 200));
    timers.push(setTimeout(() => setPhase("filled"), typingEnd + 1300));
    timers.push(setTimeout(() => {
        setTyped(0);
        setPhase("typing");
        setIndex((i) => (i + 1) % SAMPLES.length);
      }, typingEnd + 4300));
    return () => {
      clearInterval(interval);
      timers.forEach(clearTimeout);
    };
  }, [index, still]);

  const steps = [
    { n: 1, label: <L t={(c) => c.demo.steps[0]} />, on: true },
    { n: 2, label: <L t={(c) => c.demo.steps[1]} />, on: shownPhase !== "typing" },
    { n: 3, label: <L t={(c) => c.demo.steps[2]} />, on: shownPhase === "filled" },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl rounded-[2rem] border border-hairline bg-white/60 p-2 shadow-[0_30px_80px_-30px_rgba(42,49,153,0.35)] backdrop-blur">
      <div className="overflow-hidden rounded-[1.5rem] border border-hairline bg-white">
        {/* Progress strip */}
        <ol className="grid grid-cols-3 border-b border-hairline bg-canvas text-xs font-medium sm:text-sm" aria-label={copy.flowLabel}>
          {steps.map((step) => (
            <li
              key={step.n}
              className={`flex items-center justify-center gap-2 px-2 py-3.5 transition-colors duration-500 ${step.on ? "text-indigo" : "text-muted/70"}`}
            >
              <span
                className={`grid h-5 w-5 place-items-center rounded-full text-[0.65rem] font-semibold transition-colors duration-500 ${
                  step.on ? "bg-indigo text-white" : "border border-hairline bg-white"
                }`}
              >
                {step.n}
              </span>
              {step.label}
            </li>
          ))}
        </ol>

        <div className="grid md:grid-cols-[1.05fr_1fr]">
          {/* Speaker */}
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center sm:px-10">
            <div aria-hidden="true" className="relative grid h-20 w-20 place-items-center rounded-full bg-night text-white shadow-lg">
              <span className="mic-halo" aria-hidden="true" />
              <span className="mic-halo" aria-hidden="true" />
              <MicIcon width="1.9rem" height="1.9rem" className="relative" />
            </div>
            <div className="mt-5 flex h-6 items-center gap-1" aria-hidden="true">
              {[10, 22, 14, 26, 12, 20, 9].map((h, i) => (
                <span key={i} className="eq-bar" style={{ ["--h" as string]: `${h}px`, ["--d" as string]: `${i * 0.12}s` }} />
              ))}
            </div>
            <p className="mt-2 text-xs font-medium uppercase tracking-[0.14em] text-muted"><L t={(c) => c.demo.tapHint} /></p>

            <p
              lang={sample.lang}
              aria-live="off"
              className="mt-6 flex min-h-[4.5rem] items-center text-2xl font-semibold leading-snug text-night sm:text-[1.7rem]"
            >
              <span>
                “{letters.slice(0, shownTyped).join("")}
                {shownPhase !== "typing" || shownTyped >= letters.length ? "”" : <span className="caret" />}
              </span>
            </p>

            <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-label={copy.languagesLabel}>
              {LANGUAGES.map((lang) => {
                const active = lang === sample.lang && shownPhase !== "typing";
                return (
                  <li
                    key={lang}
                    lang={lang}
                    className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all duration-500 ${
                      active ? "border-indigo bg-indigo text-white shadow-md" : "border-hairline bg-white text-muted"
                    }`}
                  >
                    {active && <CheckIcon width="0.9em" height="0.9em" strokeWidth="3" />}
                    {LANGUAGE_NAMES[lang]}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Form */}
          <div className="border-t border-hairline bg-canvas/70 p-6 sm:p-8 md:border-l md:border-t-0">
            <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-muted"><L t={(c) => c.demo.formKicker} /></p>
                  <p className="mt-0.5 font-display text-xl text-night"><L t={(c) => c.demo.formTitle} /></p>
                </div>
                <span className="rounded-full bg-indigo-soft px-2.5 py-1 text-[0.7rem] font-semibold text-indigo"><L t={(_, lang) => LANGUAGE_NAMES[lang]} /></span>
              </div>

              <dl className="mt-5 space-y-4">
                <div>
                  <dt className="text-xs font-medium text-muted"><L t={(c) => c.demo.fields[0]} /></dt>
                  <dd className="mt-1.5 flex h-11 items-center rounded-lg border border-hairline bg-canvas px-3 text-base font-semibold text-night">
                    <span className={`transition-all duration-700 ${shownPhase === "filled" ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}>
                      <L t={(_, lang) => sample.written[lang]} />
                    </span>
                    {shownPhase === "filled" && (
                      <span className="ml-auto flex items-center gap-1 text-xs font-medium text-leaf">
                        <CheckIcon width="1em" height="1em" strokeWidth="3" /> <L t={(c) => c.demo.confirmed} />
                      </span>
                    )}
                  </dd>
                </div>
                {[1, 2].map((n) => (
                  <div key={n}>
                    <dt className="text-xs font-medium text-muted"><L t={(c) => c.demo.fields[n]} /></dt>
                    <dd className="mt-1.5 h-11 rounded-lg border border-dashed border-hairline bg-canvas/60" />
                  </div>
                ))}
              </dl>

              <div
                className={`mt-5 rounded-xl bg-indigo-soft px-3.5 py-2.5 text-xs leading-relaxed text-indigo-deep transition-opacity duration-700 ${
                  shownPhase === "filled" ? "opacity-100" : "opacity-0"
                }`}
              >
                <L
                  t={(c, lang) => {
                    const heard = <span lang={sample.lang} className="font-semibold">{sample.written[sample.lang]}</span>;
                    // Same language on both sides: there is no change of script to explain.
                    return sample.lang === lang ? (
                      <>
                        {c.demo.note[0]}{heard}
                        {c.demo.sameLanguage}
                      </>
                    ) : (
                      <>
                        {c.demo.note[0]}{heard}
                        {c.demo.note[1]}<span className="font-semibold">{sample.written[lang]}</span>
                        {c.demo.note[2]}
                      </>
                    );
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
