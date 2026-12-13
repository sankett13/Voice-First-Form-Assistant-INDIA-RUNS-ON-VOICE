"use client";

/**
 * The big round mic. On the home page it is an invitation to start; on the language page it
 * shows what is happening (listening, thinking, speaking) with a status line under it.
 */
import { MicIcon, SpeakerIcon, SpinnerIcon, StopIcon } from "@/components/icons";
import type { Lang } from "@/i18n/languages";
import { STRINGS } from "@/i18n/strings";
import { useVoiceStore } from "@/stores/voice.store";

const BARS = [10, 22, 14, 28, 12, 24, 9, 20, 13];

interface Props {
  /** "invite" on the home page; "live" once the flow has started. */
  mode: "invite" | "live";
  ui: (typeof STRINGS)[Lang];
  unavailable: boolean;
  onPress(): void;
  size?: "lg" | "md";
}

export function EntryMic({ mode, ui, unavailable, onPress, size = "lg" }: Props) {
  const status = useVoiceStore((state) => state.status);
  const supported = useVoiceStore((state) => state.supported);

  const invite = mode === "invite";
  const listening = status === "listening";
  const starting = status === "starting";
  const thinking = status === "thinking";
  const speaking = status === "speaking";
  const active = listening || starting;
  const label = unavailable
    ? "Voice is not set up yet"
    : thinking
      ? ui.understanding
      : speaking
        ? ui.speaking
        : starting
          ? ui.starting
          : listening
            ? ui.listening
            : ui.speak;
  const icon = size === "lg" ? "3.5rem" : "2.2rem";

  return (
    <div className="flex shrink-0 flex-col items-center self-center">
      <div className={`relative grid place-items-center ${size === "lg" ? "h-36 w-36 sm:h-44 sm:w-44" : "h-24 w-24"}`}>
        {(invite || listening) && (
          <>
            <span className="mic-halo" aria-hidden="true" />
            <span className="mic-halo" aria-hidden="true" />
          </>
        )}
        {speaking && !invite && <span className="absolute -inset-3 animate-pulse rounded-full border-2 border-indigo/30" aria-hidden="true" />}
        <button
          type="button"
          disabled={!invite && (unavailable || supported !== true || thinking)}
          onClick={onPress}
          aria-label={active ? ui.stop : invite ? "Start speaking" : ui.speak}
          className={`relative grid h-full w-full place-items-center rounded-full text-white shadow-[0_30px_60px_-20px_rgba(16,18,28,0.65)] transition-all hover:scale-105 focus-visible:outline-offset-8 disabled:cursor-not-allowed disabled:opacity-60 ${
            listening ? "bg-indigo" : "bg-night"
          }`}
        >
          {starting || thinking ? (
            <SpinnerIcon width={icon} height={icon} />
          ) : listening ? (
            <StopIcon width={icon} height={icon} />
          ) : speaking && !invite ? (
            <SpeakerIcon width={icon} height={icon} />
          ) : (
            <MicIcon width={icon} height={icon} />
          )}
        </button>
      </div>

      {!invite && (
        <div role="status" aria-live="polite" className="mt-3 flex flex-col items-center gap-1">
          <p className={`text-base font-medium ${listening ? "text-indigo" : unavailable ? "text-muted" : "text-night"}`}>{label}</p>
          <div className="flex h-5 items-center gap-1" aria-hidden="true">
            {BARS.map((h, i) => (
              <span
                key={i}
                className={listening ? "eq-bar" : "block w-[3px] rounded-full bg-hairline"}
                style={listening ? { ["--h" as string]: `${h}px`, ["--d" as string]: `${i * 0.1}s` } : { height: 4 }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
