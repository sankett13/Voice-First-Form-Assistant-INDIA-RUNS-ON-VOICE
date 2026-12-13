"use client";

/**
 * The header of every step page (language, form language, form, questions). It lives in the
 * steps layout, so it stays in place while the pages change under it; only the highlighted
 * step and its wording update. Step 1 is in English, since the language is not known yet.
 */
import { AppHeader } from "@/components/app-header";
import type { Stage } from "@/lib/api/types";
import { STRINGS } from "@/i18n/strings";
import { useSessionStore } from "@/stores/session.store";

const STEP_OF: Record<Stage, number> = {
  language_detect: 0,
  language_confirm: 0,
  form_language: 1,
  form_select: 1,
  asking: 2,
  confirming: 2,
  review: 3,
};

export function StepHeader() {
  const session = useSessionStore((state) => state.session);
  const reset = useSessionStore((state) => state.reset);
  const current = session ? STEP_OF[session.stage] : 0;
  const ui = STRINGS[current === 0 ? "en" : (session?.lang ?? "en")];
  return <AppHeader steps={ui.steps} current={current} onRestart={() => void reset()} restartLabel={ui.restart} />;
}
