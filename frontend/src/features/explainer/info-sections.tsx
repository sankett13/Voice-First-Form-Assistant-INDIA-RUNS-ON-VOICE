"use client";

/** What the product solves and how it works: the explainer under the home page's hero. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LANDING_COPY, type ContentLang } from "@/i18n/landing-copy";
import { L, LBlock } from "./multi-lang";
import { CheckIcon } from "@/components/icons";
import { LandingDemo } from "./landing-demo";

const SECTOR_TONES = [
  "bg-indigo-soft text-indigo-deep",
  "bg-saffron-soft text-[#8a4a05]",
  "bg-leaf-soft text-leaf-deep",
] as const;

function Reveal({ children, delay = 0, className = "", instant = false }: { children: ReactNode; delay?: number; className?: string; instant?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(instant);
  useEffect(() => {
    const node = ref.current;
    if (!node || instant) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [instant]);
  return (
    <div ref={ref} data-in={shown} className={`reveal ${className}`} style={{ ["--delay" as string]: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo">{children}</p>;
}

/** Indic scripts have no true italic, so only English gets the slanted accent. */
function Accent({ lang, className = "text-indigo", children }: { lang: ContentLang; className?: string; children: ReactNode }) {
  return <em className={`${className} ${lang === "en" ? "" : "not-italic"}`}>{children}</em>;
}

function Heading({ lang, title, className = "" }: { lang: ContentLang; title: readonly [string, string, string?]; className?: string }) {
  return (
    <>
      {title[0]}
      <Accent lang={lang} className={className || "text-indigo"}>{title[1]}</Accent>
      {title[2]}
    </>
  );
}

/**
 * Every text below is drawn through <L>, which stacks all languages in one place, so switching
 * the language changes only the words: no card, step or footer changes size.
 * Lists are counted from the English copy; every language has the same number of items.
 */
export function InfoSections() {
  const base = LANDING_COPY.en;

  return (
    <div className="text-night">
      {/* Demo */}
      <section className="px-5 pb-8 pt-4">
        <div className="mx-auto max-w-6xl">
          <LandingDemo />
        </div>
      </section>

      {/* Problem */}
      <section id="why" className="scroll-mt-16 px-5 py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto max-w-3xl text-center">
            <LBlock
              t={(c, lang) => (
                <>
                  <Eyebrow>{c.problem.eyebrow}</Eyebrow>
                  <h2 className="mt-4 font-display text-4xl leading-[1.15] sm:text-5xl">
                    <Heading lang={lang} title={c.problem.title} />
                  </h2>
                  <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">{c.problem.body}</p>
                </>
              )}
            />
          </Reveal>

          <div className="mt-14 grid gap-4 md:grid-cols-3 md:grid-rows-2">
            <Reveal className="md:col-span-2 md:row-span-2">
              <div className="jaali-host relative flex h-full min-h-[22rem] flex-col justify-between overflow-hidden rounded-3xl bg-night p-8 text-white sm:p-10">
                <div className="jaali-dark pointer-events-none absolute inset-0" aria-hidden="true" />
                <p className="relative text-xs font-semibold uppercase tracking-[0.18em] text-white/50"><L t={(c) => c.problem.pairLabel} /></p>
                <div className="relative mt-8 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <div className="rounded-2xl bg-white/[0.07] p-5 ring-1 ring-white/10">
                    <p className="text-xs text-white/50"><L t={(c) => c.problem.youSay} /></p>
                    <p lang="gu" className="mt-2 text-xl font-semibold leading-snug">મારું નામ હિતેશ પટેલ છે</p>
                  </div>
                  <span className="mx-auto rotate-90 text-white/40 sm:rotate-0"><Arrow /></span>
                  <div className="rounded-2xl bg-white p-5 text-night">
                    <p className="text-xs text-muted"><L t={(c) => c.problem.bankForm} /></p>
                    <p lang="en" className="mt-2 text-xl font-semibold leading-snug">Hitesh Patel</p>
                  </div>
                </div>
                <p className="relative mt-8 max-w-md font-display text-3xl leading-snug sm:text-4xl">
                  <L t={(c, lang) => <Heading lang={lang} title={c.problem.tagline} className="text-[#aab0ff]" />} />
                </p>
              </div>
            </Reveal>
            {base.problem.cards.map((_, i) => (
              <Reveal key={i} delay={(i + 1) * 100}>
                <div className="h-full rounded-3xl border border-hairline bg-white p-7">
                  <LBlock
                    t={(c) => (
                      <>
                        <p className="font-display text-2xl">{c.problem.cards[i][0]}</p>
                        <p className="mt-2 leading-relaxed text-muted">{c.problem.cards[i][1]}</p>
                      </>
                    )}
                  />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-16 border-y border-hairline bg-white px-5 py-24">
        <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <Reveal>
            <LBlock
              t={(c, lang) => (
                <>
                  <Eyebrow>{c.how.eyebrow}</Eyebrow>
                  <h2 className="mt-4 font-display text-4xl leading-[1.15] sm:text-5xl">
                    <Heading lang={lang} title={c.how.title} />
                  </h2>
                  <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">{c.how.body}</p>
                </>
              )}
            />
          </Reveal>
          <ol className="divide-y divide-hairline border-y border-hairline">
            {base.how.steps.map((_, i) => (
              <li key={i}>
                <Reveal delay={i * 100} className="flex gap-6 py-8">
                  <span className="w-14 shrink-0 font-display text-5xl leading-none text-indigo/30">0{i + 1}</span>
                  <LBlock
                    t={(c) => (
                      <>
                        <h3 className="text-xl font-semibold">{c.how.steps[i][0]}</h3>
                        <p className="mt-2 max-w-md leading-relaxed text-muted">{c.how.steps[i][1]}</p>
                      </>
                    )}
                  />
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Forms */}
      <section id="forms" className="scroll-mt-16 px-5 py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto max-w-3xl text-center">
            <LBlock
              t={(c, lang) => (
                <>
                  <Eyebrow>{c.forms.eyebrow}</Eyebrow>
                  <h2 className="mt-4 font-display text-4xl leading-[1.15] sm:text-5xl">
                    <Heading lang={lang} title={c.forms.title} />
                  </h2>
                  <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">{c.forms.body}</p>
                </>
              )}
            />
          </Reveal>
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            {base.forms.sectors.map((_, i) => (
              <Reveal key={i} delay={i * 100}>
                <div className="flex h-full flex-col rounded-3xl border border-hairline bg-white p-7">
                  <LBlock
                    t={(c) => (
                      <>
                        <span className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${SECTOR_TONES[i]}`}>{c.forms.sectors[i].ids}</span>
                        <p className="mt-10 font-display text-3xl">{c.forms.sectors[i].name}</p>
                        <p className="mt-2 leading-relaxed text-muted">{c.forms.sectors[i].note}</p>
                      </>
                    )}
                  />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy */}
      <section id="privacy" className="scroll-mt-16 px-5 pb-24">
        <Reveal>
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-night px-8 py-16 text-white sm:px-14">
            <div className="jaali-dark pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
              <div>
                <LBlock
                  t={(c, lang) => (
                    <>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#aab0ff]">{c.privacy.eyebrow}</p>
                      <h2 className="mt-4 font-display text-4xl leading-[1.1] sm:text-5xl">
                        <Heading lang={lang} title={c.privacy.title} className="text-[#aab0ff]" />
                      </h2>
                      <p className="mt-5 max-w-sm leading-relaxed text-white/60">{c.privacy.body}</p>
                    </>
                  )}
                />
              </div>
              <ul className="grid gap-4 sm:grid-cols-2">
                {base.privacy.items.map((_, i) => (
                  <li key={i} className="rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/10">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[#aab0ff]">
                      <CheckIcon width="0.9rem" height="0.9rem" strokeWidth="3" />
                    </span>
                    <LBlock
                      className="mt-4"
                      t={(c) => (
                        <>
                          <p className="font-semibold">{c.privacy.items[i][0]}</p>
                          <p className="mt-1 text-sm leading-relaxed text-white/60">{c.privacy.items[i][1]}</p>
                        </>
                      )}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-hairline">
        <p className="mx-auto max-w-6xl px-5 py-6 text-sm text-muted">
          <span className="font-semibold text-night">FormSaathi</span> · <L t={(c) => c.footer} />
        </p>
      </footer>
    </div>
  );
}
