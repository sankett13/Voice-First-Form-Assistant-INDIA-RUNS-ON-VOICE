"use client";

/**
 * Text that can switch language without moving anything around it.
 * Every language's version is drawn in the same grid cell and only the chosen one is visible,
 * so each box is always as big as its longest language and a switch changes only the words.
 */
import { createContext, useContext, type ReactNode } from "react";
import { CONTENT_LANGS, LANDING_COPY, type ContentLang, type LandingCopy } from "@/i18n/landing-copy";

const ShownLang = createContext<ContentLang>("en");

export const ShownLangProvider = ShownLang.Provider;

/** The language currently shown, for attributes such as aria-label that cannot stack. */
export function useShownLang() {
  return useContext(ShownLang);
}

export function L({ t, className = "" }: { t: (copy: LandingCopy, lang: ContentLang) => ReactNode; className?: string }) {
  const shown = useShownLang();
  return (
    <span className={`inline-grid ${className}`}>
      {CONTENT_LANGS.map(({ code }) => {
        const on = code === shown;
        return (
          <span
            key={code}
            lang={code}
            aria-hidden={!on}
            className={`col-start-1 row-start-1 transition-[opacity,visibility] duration-200 ${on ? "visible opacity-100" : "invisible opacity-0"}`}
          >
            {t(LANDING_COPY[code], code)}
          </span>
        );
      })}
    </span>
  );
}

/**
 * A whole block (eyebrow, heading and text, or a card's title and text) per language, stacked
 * the same way. Inside each language the spacing between heading and text is always the same;
 * if one language needs more room, the extra goes below the block, where it is not noticed.
 */
export function LBlock({ t, className = "" }: { t: (copy: LandingCopy, lang: ContentLang) => ReactNode; className?: string }) {
  const shown = useShownLang();
  return (
    <div className={`grid ${className}`}>
      {CONTENT_LANGS.map(({ code }) => {
        const on = code === shown;
        return (
          <div
            key={code}
            lang={code}
            aria-hidden={!on}
            className={`col-start-1 row-start-1 self-start transition-[opacity,visibility] duration-200 ${on ? "visible opacity-100" : "invisible opacity-0"}`}
          >
            {t(LANDING_COPY[code], code)}
          </div>
        );
      })}
    </div>
  );
}
