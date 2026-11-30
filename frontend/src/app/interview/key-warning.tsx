"use client";

/** A pop-up that makes sure the applicant notices that voice input is off. */
import { useEffect, useRef } from "react";
import { LANGUAGES } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { AlertIcon } from "./icons";

export function KeyWarning({ onClose }: { onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // showModal dims the page, traps focus and lets Escape close the pop-up.
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby="key-warning-title"
      aria-describedby="key-warning-text"
      onClose={onClose}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] border-2 border-ink bg-sheet p-0 text-ink shadow-2xl backdrop:bg-ink/60 print:hidden"
    >
      <div className="flex items-center gap-3 border-b-4 border-saffron bg-saffron-soft px-5 py-4">
        <AlertIcon width="1.8em" height="1.8em" className="shrink-0 text-brick" />
        <h2 id="key-warning-title" className="text-xl font-extrabold">
          Speech-to-text key not set
        </h2>
      </div>
      <div id="key-warning-text" className="space-y-3 px-5 py-4">
        {LANGUAGES.map((lang) => (
          <p key={lang} lang={lang} className="text-lg leading-snug">
            {STRINGS[lang].keyNotSet}
          </p>
        ))}
      </div>
      <div className="px-5 pb-5">
        <button type="button" autoFocus className="btn btn-primary w-full" onClick={() => dialog.current?.close()}>
          <span>
            <span lang="hi">ठीक है</span> · OK, I will type · <span lang="gu">બરાબર</span>
          </span>
        </button>
      </div>
    </dialog>
  );
}
