"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { SessionSnapshot, Stage } from "@/lib/api/types";
import { routeForStage, useSessionStore } from "@/stores/session.store";

const STEP_PAGES = ["/language", "/form-language", "/forms"] as const;

/**
 * Keeps a page in step with the server. If there is no session, or the session is at another
 * step, the browser is sent to the page for that step. Returns the session once it is right.
 *
 * When the session moves on to another step, the page keeps the last session that fitted it
 * until the next page takes over, so it never blanks out or redraws mid-way while leaving.
 */
export function useStageGuard(allowed: readonly Stage[]): SessionSnapshot | null {
  const router = useRouter();
  const ready = useSessionStore((state) => state.ready);
  const session = useSessionStore((state) => state.session);

  useEffect(() => {
    if (!ready) void useSessionStore.getState().init();
  }, [ready]);

  // Fetch the other step pages ahead of time, so moving on never waits for a page to load.
  useEffect(() => {
    for (const path of STEP_PAGES) router.prefetch(path);
    if (session?.formId) router.prefetch(`/fill/${session.formId}`);
  }, [router, session?.formId]);

  const fits = !!session && allowed.includes(session.stage);
  const lastFit = useRef<SessionSnapshot | null>(null);
  useEffect(() => {
    if (fits) lastFit.current = session;
  }, [fits, session]);

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace("/");
    else if (!fits) router.replace(routeForStage(session.stage, session.formId));
  }, [ready, session, fits, router]);

  // eslint-disable-next-line react-hooks/refs -- a snapshot for the moment of leaving, not live state
  return fits ? session : session ? lastFit.current : null;
}
