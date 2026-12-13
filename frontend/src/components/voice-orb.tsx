"use client";

/** The one control for hands-free use: it shows whether we are speaking, listening or thinking. */
import type { Strings } from "@/i18n/strings";
import { useVoiceStore } from "@/stores/voice.store";
import { MicIcon, SpeakerIcon, SpinnerIcon, StopIcon } from "./icons";

const BARS = [10, 22, 14, 28, 12, 24, 9, 20, 13];

export function VoiceOrb({
  ui,
  onSpeak,
  size = "lg",
  unavailable = false,
  row = false,
  pausedLabel,
}: {
  ui: Strings;
  onSpeak(): void;
  size?: "md" | "lg";
  /** No speech service is set up: show the mic, but say why it cannot be used. */
  unavailable?: boolean;
  /** Orb and status side by side, to save height. */
  row?: boolean;
  /** Set while the conversation is paused. */
  pausedLabel?: string;
}) {
  const status = useVoiceStore((state) => state.status);
  const supported = useVoiceStore((state) => state.supported);
  const finish = useVoiceStore((state) => state.finish);

  const listening = status === "listening";
  const starting = status === "starting";
  const thinking = status === "thinking";
  const speaking = status === "speaking";
  const active = listening || starting;
  const dim = size === "lg" ? "h-28 w-28" : "h-16 w-16 shrink-0";
  const icon = size === "lg" ? "2.3rem" : "1.5rem";

  const label = unavailable
    ? "Voice is not set up yet"
    : thinking
      ? ui.understanding
      : pausedLabel
        ? pausedLabel
      : speaking
        ? ui.speaking
        : starting
          ? ui.starting
          : listening
            ? ui.listening
            : ui.speak;

  return (
    <div className={row ? "flex items-center gap-5" : "flex flex-col items-center"}>
      <div className={`relative grid place-items-center ${dim}`}>
        {listening && (
          <>
            <span className="mic-halo" aria-hidden="true" />
            <span className="mic-halo" aria-hidden="true" />
          </>
        )}
        {speaking && <span className="absolute -inset-3 animate-pulse rounded-full border-2 border-indigo/30" aria-hidden="true" />}
        <button
          type="button"
          disabled={unavailable || supported !== true || thinking}
          onClick={active ? finish : onSpeak}
          aria-label={active ? ui.stop : ui.speak}
          className={`relative grid h-full w-full place-items-center rounded-full text-white shadow-[0_18px_40px_-14px_rgba(16,18,28,0.6)] transition-all hover:scale-[1.04] disabled:cursor-not-allowed disabled:opacity-60 ${
            listening ? "bg-indigo" : "bg-night"
          }`}
        >
          {thinking || starting ? (
            <SpinnerIcon width={icon} height={icon} />
          ) : listening ? (
            <StopIcon width={icon} height={icon} />
          ) : speaking ? (
            <SpeakerIcon width={icon} height={icon} />
          ) : (
            <MicIcon width={icon} height={icon} />
          )}
        </button>
      </div>

      <div role="status" aria-live="polite" className={row ? "flex flex-col items-start gap-2 text-left" : "mt-5 flex flex-col items-center gap-2"}>
        <p className={`${row ? "" : "flex min-h-14 items-center text-center leading-7"} text-lg font-medium ${listening ? "text-indigo" : unavailable ? "text-muted" : "text-night"}`}>{label}</p>
        <div className="flex h-6 items-center gap-1" aria-hidden="true">
          {BARS.map((h, i) => (
            <span
              key={i}
              className={listening ? "eq-bar" : "block w-[3px] rounded-full bg-hairline"}
              style={listening ? { ["--h" as string]: `${h + 6}px`, ["--d" as string]: `${i * 0.1}s` } : { height: 4 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
