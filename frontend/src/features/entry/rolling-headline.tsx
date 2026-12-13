"use client";

/** The hero headline, the "start speaking" prompt and the "see how it works" label, flipped together through each language. */
import { useState, useSyncExternalStore } from "react";

const SLIDES = [
  { lang: "en", first: "Speak in your language.", lead: "Fill the form ", accent: "in theirs.", prompt: "Tap the mic and start speaking in your language.", seeHow: "See how it works" },
  { lang: "hi", first: "अपनी भाषा में बोलें।", lead: "फ़ॉर्म ", accent: "उनकी भाषा में भरें।", prompt: "माइक दबाइए और अपनी भाषा में बोलना शुरू कीजिए।", seeHow: "देखिए यह कैसे काम करता है" },
  { lang: "gu", first: "તમારી ભાષામાં બોલો.", lead: "ફોર્મ ", accent: "તેમની ભાષામાં ભરો.", prompt: "માઇક દબાવો અને તમારી ભાષામાં બોલવાનું શરૂ કરો.", seeHow: "જુઓ આ કેવી રીતે કામ કરે છે" },
  { lang: "mr", first: "तुमच्या भाषेत बोला.", lead: "फॉर्म ", accent: "त्यांच्या भाषेत भरा.", prompt: "माइक दाबा आणि तुमच्या भाषेत बोलायला सुरुवात करा.", seeHow: "हे कसे चालते ते पाहा" },
  { lang: "bn", first: "আপনার ভাষায় বলুন।", lead: "ফর্ম ", accent: "তাদের ভাষায় পূরণ করুন।", prompt: "মাইক চাপুন এবং আপনার ভাষায় বলা শুরু করুন।", seeHow: "দেখুন এটি কীভাবে কাজ করে" },
  { lang: "kn", first: "ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ.", lead: "ಫಾರ್ಮ್ ", accent: "ಅವರ ಭಾಷೆಯಲ್ಲಿ ತುಂಬಿ.", prompt: "ಮೈಕ್ ಒತ್ತಿ ಮತ್ತು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಪ್ರಾರಂಭಿಸಿ.", seeHow: "ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ ನೋಡಿ" },
] as const;

const HOLD_MS = 3200;

/**
 * One shared clock, so every piece of rolling text changes at the same moment
 * wherever it sits on the screen.
 */
let tick = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    tick += 1;
    listeners.forEach((notify) => notify());
  }, HOLD_MS);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function useRolling() {
  const now = useSyncExternalStore(subscribe, () => tick, () => 0);
  // A piece that mounts mid-rotation has no slide to flip away from.
  const [mountedAt] = useState(now);
  const index = now % SLIDES.length;
  const previous = now > mountedAt ? (now - 1) % SLIDES.length : null;
  return (i: number) => (i === index ? "in" : i === previous ? "out" : "idle");
}

export function RollingCopy() {
  const stateOf = useRolling();
  const showing = (i: number) => stateOf(i) === "in";

  return (
    <>
      <h1 className="roll-stage mt-6 font-display text-[2.5rem] leading-[1.12] tracking-tight sm:text-6xl">
        {SLIDES.map((slide, i) => (
          <span key={slide.lang} lang={slide.lang} data-state={stateOf(i)} aria-hidden={!showing(i)} className="roll-slide self-end text-balance">
            {slide.first}
            <br />
            {slide.lead}
            <em className={`text-indigo ${slide.lang === "en" ? "" : "not-italic"}`}>{slide.accent}</em>
          </span>
        ))}
      </h1>
      <p className="roll-stage mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
        {SLIDES.map((slide, i) => (
          <span key={slide.lang} lang={slide.lang} data-state={stateOf(i)} aria-hidden={!showing(i)} className="roll-slide self-start text-balance">
            {slide.prompt}
          </span>
        ))}
      </p>
    </>
  );
}
