"use client";

/**
 * The header of the home page. The working screens show the steps; the home page shows a way
 * in ("Pick your language", which starts the flow) and links that scroll to each section.
 * The link of the section on screen is highlighted.
 */
import { useEffect, useState } from "react";
import { MicIcon } from "@/components/icons";

export const LANDING_SECTIONS = [
  { id: "how-it-works", label: "How it works" },
  { id: "why", label: "Why FormSaathi" },
  { id: "forms", label: "Forms" },
  { id: "privacy", label: "Privacy" },
] as const;

function scrollToId(id: string) {
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (id === "top") window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
  else document.getElementById(id)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
}

export function LandingHeader({ onStart }: { onStart(): void }) {
  const [current, setCurrent] = useState<string | null>(null);

  // A section counts as "on screen" once it crosses the band just under the header.
  useEffect(() => {
    const nodes = LANDING_SECTIONS.map(({ id }) => document.getElementById(id)).filter((node): node is HTMLElement => !!node);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    nodes.forEach((node) => observer.observe(node));
    const atTop = () => {
      if (window.scrollY < 200) setCurrent(null);
    };
    window.addEventListener("scroll", atTop, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", atTop);
    };
  }, []);

  return (
    <header style={{ viewTransitionName: "site-header" }} className="sticky top-0 z-40 border-b border-hairline/70 bg-canvas/80 backdrop-blur-md print:hidden">
      <div className="tricolour" aria-hidden="true" />
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-5">
        <button type="button" onClick={() => scrollToId("top")} className="justify-self-start font-semibold tracking-tight">
          <span className="text-base sm:text-lg">FormSaathi</span>
        </button>

        <nav aria-label="Home page" className="flex items-center gap-1 text-sm font-medium">
          <button
            type="button"
            onClick={onStart}
            className="flex items-center gap-1.5 rounded-full bg-night px-4 py-2 text-white shadow-sm transition-colors hover:bg-night-soft"
          >
            <MicIcon width="0.95rem" height="0.95rem" />
            Pick your language
          </button>
          {LANDING_SECTIONS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(event) => {
                event.preventDefault();
                scrollToId(id);
              }}
              aria-current={current === id ? "location" : undefined}
              className={`hidden rounded-full px-3.5 py-2 transition-colors md:inline-block ${
                current === id ? "bg-indigo-soft text-indigo-deep" : "text-muted hover:text-night"
              }`}
            >
              {label}
            </a>
          ))}
        </nav>

        <span aria-hidden="true" />
      </div>
    </header>
  );
}
