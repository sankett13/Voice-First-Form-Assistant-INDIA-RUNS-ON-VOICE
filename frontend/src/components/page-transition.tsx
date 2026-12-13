import { ViewTransition, type ReactNode } from "react";

/**
 * Wraps each page so that moving between steps is one smooth hand-over: the old page fades
 * out quickly, then the new one fades in with a small rise (see "page-out" and "page-in" in
 * globals.css). It goes in each page, not the layout, because layouts never enter or exit.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}
