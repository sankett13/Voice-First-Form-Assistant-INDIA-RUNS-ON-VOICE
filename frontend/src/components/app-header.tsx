"use client";

/** The slim header of the working screens: name, where you are, and a way to start over. */
import { CheckIcon } from "@/components/icons";

export function AppHeader({ steps, current, onRestart, restartLabel }: { steps: readonly string[]; current: number; onRestart(): void; restartLabel: string }) {
  return (
    <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-20 border-b border-hairline/70 bg-canvas/80 backdrop-blur-md print:hidden">
      <div className="tricolour" aria-hidden="true" />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5">
        <button type="button" onClick={onRestart} className="font-semibold tracking-tight">
          <span className="text-base sm:text-lg">FormSaathi</span>
        </button>

        <ol className="flex items-center gap-1.5 text-xs font-medium sm:gap-2 sm:text-sm" aria-label="Progress">
          {steps.map((label, i) => {
            const done = i < current;
            const here = i === current;
            return (
              <li
                key={label}
                aria-current={here ? "step" : undefined}
                className={`items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-colors sm:flex sm:px-3.5 ${
                  here ? "flex bg-night text-white" : done ? "hidden text-indigo" : "hidden text-muted"
                }`}
              >
                <span
                  className={`grid h-4 w-4 place-items-center rounded-full text-[0.6rem] font-semibold ${
                    here ? "bg-white/20" : done ? "bg-indigo text-white" : "border border-hairline"
                  }`}
                >
                  {done ? <CheckIcon width="0.7rem" height="0.7rem" strokeWidth="3.5" /> : i + 1}
                </span>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>

        <button type="button" onClick={onRestart} className="rounded-full px-1 py-2 text-right text-xs font-medium sm:px-3 sm:text-sm text-muted transition-colors hover:text-night">
          {restartLabel}
        </button>
      </div>
    </header>
  );
}
