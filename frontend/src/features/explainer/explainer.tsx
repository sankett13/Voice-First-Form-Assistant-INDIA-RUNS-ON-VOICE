"use client";

/**
 * The explainer on the home page. It stays in one language (English to start); the picker on
 * the side switches it. Only the words change: every text keeps the room of its longest
 * language, so nothing on the page grows, shrinks or moves.
 */
import { useState } from "react";
import { type ContentLang, CONTENT_LANGS } from "@/i18n/landing-copy";
import { InfoSections } from "./info-sections";
import { ShownLangProvider } from "./multi-lang";

export function Explainer() {
  const [shown, setShown] = useState<ContentLang>("en");

  return (
    <section id="explainer" aria-label="About FormSaathi" className="relative scroll-mt-16">
      <div className="sticky top-24 z-30 h-0">
        <div className="mx-auto flex max-w-6xl justify-end px-5">
          <label className="flex items-center gap-2 rounded-full border border-hairline bg-white/95 py-1.5 pl-3.5 pr-2 text-sm text-muted shadow-md backdrop-blur">
            <svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
            </svg>
            <span className="sr-only">Language</span>
            <select
              value={shown}
              onChange={(event) => setShown(event.target.value as ContentLang)}
              className="cursor-pointer rounded-full bg-transparent py-1 pr-1 font-medium text-night outline-none focus-visible:ring-2 focus-visible:ring-indigo/40"
            >
              {CONTENT_LANGS.map(({ code, name }) => (
                <option key={code} value={code} lang={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="overflow-x-clip">
        <ShownLangProvider value={shown}>
          <InfoSections />
        </ShownLangProvider>
      </div>
    </section>
  );
}
