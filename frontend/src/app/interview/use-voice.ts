"use client";

/** One voice turn at a time: either recorded audio plays or the microphone listens. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { detectLanguage, type Lang } from "@/i18n/languages";
import { playClips, primePlayback, stopPlayback, type Clip } from "@/speech/audio-player";
import {
  isRecognitionSupported,
  listen,
  primeAudio,
  type ListenSession,
  type RecognitionError,
  type SpeechLang,
} from "@/speech/recognition";

export type VoiceStatus = "idle" | "speaking" | "starting" | "listening";

export interface HearOptions {
  lang: SpeechLang;
  /** For digit strings: keep listening through pauses, stop after silence. */
  digits: boolean;
  /** `detected` is only filled when lang is "auto". */
  onHeard(transcript: string, detected: Lang | null): void;
}

const noSubscription = () => () => {};

export function useVoice() {
  const supported = useSyncExternalStore<boolean | null>(noSubscription, isRecognitionSupported, () => null);

  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<RecognitionError | null>(null);

  const session = useRef<ListenSession | null>(null);
  // Bumped on every new turn, so late events from an old turn are ignored.
  const turn = useRef(0);

  function halt() {
    turn.current += 1;
    session.current?.cancel();
    session.current = null;
    stopPlayback();
  }

  function stop() {
    halt();
    setStatus("idle");
  }

  function say(clips: Clip[], onDone?: () => void) {
    halt();
    setError(null);
    const mine = turn.current;
    setStatus("speaking");
    playClips(clips, () => {
      if (mine !== turn.current) return;
      setStatus("idle");
      onDone?.();
    });
  }

  function hear({ lang, digits, onHeard }: HearOptions) {
    halt();
    const mine = turn.current;
    setError(null);
    setStatus("starting");

    let latest = "";
    let whisperLanguage: string | undefined;
    let failed = false;
    session.current = listen({
      lang,
      continuous: digits,
      silenceMs: digits ? 2500 : undefined,
      onStart: () => mine === turn.current && setStatus("listening"),
      onTranscript: (text) => {
        if (mine !== turn.current) return;
        latest = text;
        setTranscript(text);
      },
      onDetectedLanguage: (language) => {
        whisperLanguage = language;
      },
      onError: (reason) => {
        if (mine !== turn.current) return;
        failed = true;
        setError(reason);
      },
      onEnd: () => {
        if (mine !== turn.current) return;
        session.current = null;
        setStatus("idle");
        // No automatic retry after an error, so it can never loop.
        if (latest && !failed) {
          onHeard(latest, lang === "auto" ? detectLanguage(latest, whisperLanguage) : null);
        }
      },
    });
  }

  useEffect(
    () => () => {
      turn.current += 1;
      session.current?.cancel();
      stopPlayback();
    },
    [],
  );

  return {
    supported,
    /** Call from a tap or click, so the browser allows the microphone and audio later. */
    prime: () => {
      primeAudio();
      primePlayback();
    },
    status,
    transcript,
    error,
    say,
    hear,
    stop,
    /** Finish listening and use what has been heard. */
    finish: () => session.current?.stop(),
    clearTranscript: () => setTranscript(""),
  };
}

export type Voice = ReturnType<typeof useVoice>;
