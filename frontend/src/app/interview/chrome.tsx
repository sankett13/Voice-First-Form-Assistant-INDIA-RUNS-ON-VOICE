"use client";

/** Pieces shared by every screen: the wordmark, the progress steps and the language tiles. */
import { LANGUAGE_NAMES, LANGUAGES, type Lang } from "@/i18n/languages";
import { CheckIcon, LogoMark } from "./icons";

export const LANGUAGE_ENGLISH: Record<Lang, string> = { hi: "Hindi", en: "English", gu: "Gujarati" };

export function Wordmark({ size = 32, compact = false }: { size?: number; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={size} />
      {/* On a phone the app header has no room for the name next to the controls. */}
      <span className={`text-lg font-bold tracking-tight ${compact ? "hidden sm:inline" : ""}`}>Voice-First Form Assistant</span>
    </div>
  );
}

/** Where the applicant is: language, form, questions, review. */
export function Steps({ labels, current }: { labels: readonly string[]; current: number }) {
  return (
    <ol className="mx-auto flex max-w-6xl gap-4 overflow-x-auto px-5 pb-3 text-sm sm:gap-8" aria-label="Progress">
      {labels.map((label, index) => {
        const done = index < current;
        const here = index === current;
        return (
          <li
            key={label}
            aria-current={here ? "step" : undefined}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-1 font-semibold ${
              here ? "border-saffron text-ink" : done ? "border-navy text-navy" : "border-transparent text-ink-soft"
            }`}
          >
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
                done ? "bg-navy text-white" : here ? "bg-saffron text-ink" : "border border-ink-soft"
              }`}
            >
              {done ? <CheckIcon width="0.9em" height="0.9em" strokeWidth="3" /> : index + 1}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

export function LanguageTiles({
  onPick,
  label,
  selected,
}: {
  onPick(lang: Lang): void;
  label: string;
  selected?: Lang;
}) {
  return (
    <div>
      <p className="label mb-3">{label}</p>
      <div className="grid grid-cols-3 gap-3">
        {LANGUAGES.map((lang) => (
          <button
            key={lang}
            type="button"
            aria-pressed={selected === lang}
            onClick={() => onPick(lang)}
            className={`flex min-h-20 flex-col items-center justify-center gap-0.5 border-2 px-2 py-3 transition-colors ${
              selected === lang ? "border-navy bg-navy text-white" : "border-ink bg-sheet hover:bg-paper-deep"
            }`}
          >
            <span lang={lang} className="text-xl font-bold">{LANGUAGE_NAMES[lang]}</span>
            <span className={`text-xs ${selected === lang ? "text-white/80" : "text-ink-soft"}`}>{LANGUAGE_ENGLISH[lang]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
