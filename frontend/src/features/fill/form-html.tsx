"use client";

/**
 * One printed form, drawn from the HTML the backend holds for it. This component only fills
 * the boxes and marks the active one; the look comes from the form's own stylesheet.
 */
import { useEffect, useRef } from "react";
import type { PublicField } from "@/lib/api/types";
import { applyAnswers, fieldAt, type FillState } from "./apply-answers";

interface Props extends FillState {
  html: string;
  fields: readonly PublicField[];
  onField(fieldId: string): void;
}

export function FormHtml({ html, fields, answers, pending, held, active, pane, lang, onField }: Props) {
  const root = useRef<HTMLDivElement>(null);

  // The HTML is set once per variant; this effect keeps the boxes in step with the answers.
  useEffect(() => {
    if (root.current) applyAnswers(root.current, fields, { answers, pending, held, active, pane, lang });
  }, [html, fields, answers, pending, held, active, pane, lang]);

  const activeKey = active.join(",");
  useEffect(() => {
    if (!activeKey || !root.current) return;
    const cell = root.current.querySelector<HTMLElement>(`[data-cell="${activeKey.split(",")[0]}"]`);
    cell?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeKey, html]);

  return (
    <div
      ref={root}
      onClick={(event) => {
        const fieldId = fieldAt(event.target);
        if (fieldId) onField(fieldId);
      }}
      // The HTML is our own form file served by our backend, not user input.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
