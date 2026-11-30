"use client";

/** The first screen: what this is, what to expect, and which languages the demo understands. */
import { LANGUAGE_NAMES, LANGUAGES } from "@/i18n/languages";
import { LANGUAGE_ENGLISH, Wordmark } from "./chrome";
import { CheckIcon, MicIcon } from "./icons";

const HOW_IT_WORKS = [
  ["Say your name", "We listen for the language you speak and ask you to confirm it."],
  ["Choose a form", "Pick one of three sample forms. Each is written in its own language."],
  ["Answer by voice", "Each question is spoken to you. Say the answer, then confirm it with yes or no."],
  ["Review and print", "Check every answer, change any of them, then print or save the form as a PDF."],
] as const;

const BEFORE_YOU_START = [
  "Allow the microphone when the browser asks.",
  "Use a quiet place. Headphones stop the microphone hearing the questions.",
  "Start speaking when you see “Listening”. Short, clear answers work best.",
  "Use made-up details. Your speech is sent to online services.",
  "Nothing is saved or submitted. Refreshing the page clears everything.",
] as const;

export function Landing({ onStart, supported }: { onStart(): void; supported: boolean | null }) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Wordmark />
        <span className="label shrink-0 whitespace-nowrap border border-ink px-2 py-1">Prototype demo</span>
      </header>

      <main className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-4 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl">
            Fill in a government form by speaking.
          </h1>
          <p className="mt-5 max-w-xl text-xl text-ink-soft">
            Answer a few questions aloud, in your own language. The form fills in as you speak, in the language the office needs.
          </p>

          <section aria-labelledby="languages" className="mt-8 max-w-xl border-l-4 border-saffron bg-saffron-soft p-4">
            <h2 id="languages" className="font-bold">This demo understands three languages only</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {LANGUAGES.map((lang) => (
                <li key={lang} className="border border-ink bg-sheet px-3 py-1.5">
                  <span lang={lang} className="font-bold">{LANGUAGE_NAMES[lang]}</span>
                  <span className="ml-2 text-sm text-ink-soft">{LANGUAGE_ENGLISH[lang]}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-base">
              Speech in any other language will not be recognised yet. The three sample forms are not official forms.
            </p>
          </section>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button type="button" className="btn btn-primary min-h-14 px-7 text-lg" onClick={onStart}>
              <MicIcon width="1.4em" height="1.4em" />
              <span>
                <span lang="hi">शुरू करें</span> · Start · <span lang="gu">શરૂ કરો</span>
              </span>
            </button>
            <p className="text-base text-ink-soft">Takes about two minutes.</p>
          </div>
          {supported === false && (
            <p role="alert" className="mt-4 max-w-xl border border-brick/40 bg-brick-soft p-3 text-brick-deep">
              This browser cannot use the microphone here. Open http://localhost:3000 in an up-to-date browser.
            </p>
          )}

          <section aria-labelledby="how" className="mt-14 max-w-xl">
            <h2 id="how" className="label">How it works</h2>
            <ol className="mt-4 divide-y divide-rule border-y border-rule">
              {HOW_IT_WORKS.map(([title, text], index) => (
                <li key={title} className="flex gap-4 py-4">
                  <span className="w-8 shrink-0 text-3xl font-extrabold leading-none tabular-nums text-navy">{index + 1}</span>
                  <div>
                    <h3 className="font-bold">{title}</h3>
                    <p className="text-ink-soft">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="before" className="mt-10 max-w-xl">
            <h2 id="before" className="label">Before you start</h2>
            <ul className="mt-4 space-y-2.5">
              {BEFORE_YOU_START.map((item) => (
                <li key={item} className="flex gap-3">
                  <CheckIcon className="mt-1 shrink-0 text-leaf" strokeWidth="2.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside aria-label="Example" className="lg:sticky lg:top-8 lg:self-start">
          <p className="label mb-3">Example</p>
          <div className="border border-rule bg-sheet p-4">
            <p className="label">You say · Hindi</p>
            <p lang="hi" className="mt-1 text-xl">“मेरा नाम रमेश कुमार है”</p>
          </div>
          <svg viewBox="0 0 24 32" width="24" height="32" className="mx-auto my-1 text-ink-soft" aria-hidden="true">
            <path d="M12 2v24M5 19l7 8 7-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="border border-rule bg-sheet p-5 shadow-[0_10px_24px_-18px_rgba(28,27,23,0.45)]">
            <p className="label">The form fills in · Gujarati</p>
            <p lang="gu" className="mt-2 text-lg font-bold">આવકના પ્રમાણપત્ર માટેની અરજી</p>
            <table className="mt-3 w-full border-collapse border-y-2 border-ink">
              <tbody>
                <tr className="border-b border-rule">
                  <th lang="gu" scope="row" className="w-1/2 px-2 py-2.5 text-left text-base font-semibold">1. અરજદારનું નામ</th>
                  <td lang="gu" className="px-2 py-2.5 text-lg font-semibold text-navy">રમેશ કુમાર</td>
                </tr>
                <tr>
                  <th lang="gu" scope="row" className="px-2 py-2.5 text-left text-base font-semibold">2. પિતાનું નામ</th>
                  <td className="px-2 py-2.5 text-ink-soft">…</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-base text-ink-soft">
            You also see a translation in your own language, and you confirm each answer before it goes on the form.
          </p>
        </aside>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-sm text-ink-soft">
          <p>Built for “India Runs on Voice”. Sample forms only.</p>
        </div>
      </footer>
    </div>
  );
}
