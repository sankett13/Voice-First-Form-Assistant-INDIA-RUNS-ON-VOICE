"use client";

import { useState } from "react";
import type { Strings } from "@/i18n/strings";
import { AlertIcon, MicIcon, ReplayIcon, SpeakerIcon, SpinnerIcon, StopIcon } from "./icons";
import type { Voice } from "./use-voice";

interface MicPanelProps {
  voice: Voice;
  ui: Strings;
  /** True while a language model is reading the answer. */
  busy: boolean;
  /** A problem that is not a microphone error, or a reason for asking again. */
  notice: string | null;
  onSpeak(): void;
  onType(text: string): void;
  onReplay?: () => void;
  /** Hides the typing box, for screens where typing makes no sense. */
  canType?: boolean;
  /** False when no speech key is set: the microphone is replaced by the typing box. */
  voiceReady?: boolean;
  /** Hides the heard text, when it is already shown somewhere else on screen. */
  hideTranscript?: boolean;
}

export function MicPanel({ voice, ui, busy, notice, onSpeak, onType, onReplay, canType = true, voiceReady = true, hideTranscript = false }: MicPanelProps) {
  const [typed, setTyped] = useState("");
  const listening = voice.status === "listening";
  const active = listening || voice.status === "starting";

  const label = busy
    ? ui.understanding
    : voice.status === "speaking"
      ? ui.speaking
      : voice.status === "starting"
        ? ui.starting
        : listening
          ? ui.listening
          : ui.speak;

  const typingForm = (
    <form
      className="mt-3 flex gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!typed.trim()) return;
        onType(typed.trim());
        setTyped("");
      }}
    >
      <input
        aria-label={voiceReady ? ui.typeInstead : ui.typeAnswer}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        className="min-h-12 min-w-0 flex-1 rounded-lg border-2 border-ink/40 bg-sheet px-3 text-base focus:border-navy"
      />
      <button type="submit" className="btn btn-outline">
        {ui.send}
      </button>
    </form>
  );

  return (
    <div className="space-y-4">
      {!voiceReady && onReplay && (
        <button type="button" onClick={onReplay} className="link-button inline-flex items-center gap-1.5 text-base">
          <ReplayIcon />
          {ui.replay}
        </button>
      )}
      <div className={voiceReady ? "flex items-center gap-4" : "hidden"}>
        <div className="relative grid h-20 w-20 shrink-0 place-items-center">
          {listening && (
            <>
              <span className="mic-ring" />
              <span className="mic-ring" />
            </>
          )}
          <button
            type="button"
            disabled={voice.supported !== true || busy}
            onClick={active ? voice.finish : onSpeak}
            aria-label={active ? ui.stop : ui.speak}
            className={`relative grid h-20 w-20 place-items-center rounded-full text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              active ? "bg-brick hover:bg-brick-deep" : "bg-navy hover:bg-navy-deep"
            }`}
          >
            {busy ? (
              <SpinnerIcon width="2em" height="2em" />
            ) : active ? (
              <StopIcon width="2em" height="2em" />
            ) : (
              <MicIcon width="2em" height="2em" />
            )}
          </button>
        </div>

        <div role="status" aria-live="polite" className="min-w-0">
          <p className="flex items-center gap-2 text-lg font-semibold">
            {voice.status === "speaking" && !busy && <SpeakerIcon className="shrink-0 text-navy" />}
            <span className={listening ? "text-brick" : undefined}>{label}</span>
          </p>
          {listening && (
            <div className="mt-2 flex h-6 items-center gap-1" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span key={bar} className="wave-bar" />
              ))}
            </div>
          )}
          {onReplay && !active && !busy && (
            <button type="button" onClick={onReplay} className="link-button mt-1 inline-flex items-center gap-1.5 text-base">
              <ReplayIcon />
              {ui.replay}
            </button>
          )}
        </div>
      </div>

      {voice.error && (
        <p role="alert" className="flex gap-3 rounded-lg border border-brick/40 bg-brick-soft p-3 text-brick-deep">
          <AlertIcon className="mt-1 shrink-0" />
          <span>{ui.micErrors[voice.error] ?? ui.micErrors.unknown}</span>
        </p>
      )}
      {notice && (
        <p role="alert" className="flex gap-3 rounded-lg border border-saffron/50 bg-saffron-soft p-3 text-ink">
          <AlertIcon className="mt-1 shrink-0 text-saffron" />
          <span>{notice}</span>
        </p>
      )}

      {voice.transcript && !hideTranscript && (
        <figure className="border-l-4 border-navy bg-sheet px-4 py-3">
          <figcaption className="label">{ui.heard}</figcaption>
          <blockquote className="mt-0.5 text-lg">{voice.transcript}</blockquote>
        </figure>
      )}

      {canType &&
        (voiceReady ? (
          <details className="group">
            <summary className="link-button cursor-pointer text-base">{ui.typeInstead}</summary>
            {typingForm}
          </details>
        ) : (
          <div>
            <p className="font-bold">{ui.typeAnswer}</p>
            {typingForm}
          </div>
        ))}
    </div>
  );
}
