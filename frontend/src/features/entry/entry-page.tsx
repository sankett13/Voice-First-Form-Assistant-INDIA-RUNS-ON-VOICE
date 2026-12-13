"use client";

/**
 * The home page: the rolling headline, the big mic and the explainer. Pressing the mic starts
 * a session and moves to the language page (/language), which listens for the applicant's name.
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LandingHeader } from "@/components/landing-header";
import { Explainer } from "@/features/explainer/explainer";
import { STRINGS } from "@/i18n/strings";
import { API_ORIGIN } from "@/lib/api/client";
import { routeForStage, useSessionStore } from "@/stores/session.store";
import { useVoiceStore } from "@/stores/voice.store";
import { EntryMic } from "./entry-mic";
import { RollingCopy } from "./rolling-headline";

export function EntryPage() {
  const router = useRouter();
  const session = useSessionStore((state) => state.session);
  const ready = useSessionStore((state) => state.ready);
  const offline = useSessionStore((state) => state.offline);
  const entryStarted = useSessionStore((state) => state.entryStarted);
  const capabilities = useSessionStore((state) => state.capabilities);
  const { start, init } = useSessionStore.getState();
  const supported = useVoiceStore((state) => state.supported);

  useEffect(() => {
    void init();
    router.prefetch("/language");
  }, [init, router]);

  // Once the mic is pressed, or when coming back to a session that is past step 1, go to its page.
  // A saved session still waiting for a name stays on the home page until the mic is pressed.
  useEffect(() => {
    if (!session) return;
    if (session.stage === "language_detect" && !entryStarted) return;
    router.replace(routeForStage(session.stage, session.formId));
  }, [session, entryStarted, router]);

  const ui = STRINGS.en;
  const voiceReady = capabilities.stt && supported !== false;

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-canvas text-night">
      {/* The colour wash runs a little past the hero and fades out, so there is no hard edge above the demo. */}
      <div aria-hidden="true" className="hero-wash pointer-events-none absolute inset-x-0 top-0 h-[115dvh] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
      <LandingHeader onStart={() => void start()} />

      <main className="relative">
        <section className="relative mx-auto flex max-w-4xl flex-col px-5 pt-8 text-center">
          <div className="flex h-[calc((100dvh-4.25rem)/2-8rem)] min-h-[16rem] flex-none flex-col justify-end pb-12 sm:h-[calc((100dvh-4.25rem)/2-9rem)]">
            <RollingCopy />
          </div>

          <EntryMic mode="invite" ui={ui} unavailable={!voiceReady} onPress={() => void start()} />

          <div className="flex flex-col pb-6 pt-16">
            {supported === false && (
              <p role="alert" className="mx-auto max-w-md rounded-xl border border-brick/30 bg-brick-soft px-4 py-3 text-sm text-brick-deep">
                This browser cannot use the microphone here. Open {typeof window === "undefined" ? "http://localhost:3000" : window.location.origin} in an up-to-date browser.
              </p>
            )}
            {offline && ready && (
              <p role="alert" className="mx-auto mt-3 max-w-md rounded-xl border border-brick/30 bg-brick-soft px-4 py-3 text-sm text-brick-deep">
                The server at {API_ORIGIN} could not be reached. Start the backend and refresh.
              </p>
            )}
          </div>
        </section>
      </main>

      <div className="relative">
        <Explainer />
      </div>
    </div>
  );
}
