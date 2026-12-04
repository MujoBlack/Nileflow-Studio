import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, TouchEvent } from "react";
import Reveal from "@/components/base/Reveal";
import SectionHeading from "@/components/base/SectionHeading";
import StarLattice from "@/components/base/StarLattice";
import { reviewPhrases, reviews } from "@/mocks/reviews";
import type { Review } from "@/mocks/reviews";
import { siteInfo } from "@/mocks/site";
import Icon from "@/components/base/Icon";

/** how long a review stays up before the next one comes in */
const DURATION = 7000;

/** what the Google listing actually shows */
const GOOGLE_RATING = "5.0";
const GOOGLE_COUNT = 2;

function Stars({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-1 ${className}`} aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <Icon key={i} name="ri-star-fill" className="text-[15px] text-primary-500" />
      ))}
    </span>
  );
}

function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-grid flex-none place-items-center rounded-full bg-white font-semibold leading-none text-[#4285f4]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.6) }}
    >
      G
    </span>
  );
}

/** the excerpt with its highlight words in teal */
function Excerpt({ review }: { review: Review }) {
  const text = review.excerpt || review.quote;
  const mark = review.highlight;
  const at = mark ? text.indexOf(mark) : -1;
  if (!mark || at < 0) return <>“{text}”</>;
  return (
    <>
      “{text.slice(0, at)}
      <em className="not-italic text-primary-500">{mark}</em>
      {text.slice(at + mark.length)}”
    </>
  );
}

function ScorePanel() {
  return (
    <div className="flex flex-col justify-between gap-7 rounded-card border border-white/[0.08] bg-background-100 p-6 md:p-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 lg:block">
        <GoogleMark size={28} />
        <div className="lg:mt-5">
          <span className="font-display text-[clamp(2.8rem,5vw,4.5rem)] font-bold leading-none text-foreground-950">
            {GOOGLE_RATING}
          </span>
        </div>
        <div>
          <Stars className="lg:mt-3" />
          <p className="mt-1.5 text-[13px] text-foreground-600">{GOOGLE_COUNT} reviews on Google</p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col">
        <a
          href={siteInfo.googleReviewsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill bg-primary-500 px-5 py-3 text-[13px] font-semibold text-background-50 transition-colors duration-200 hover:bg-primary-400"
        >
          Leave a review
        </a>
        <a
          href={siteInfo.googleReviewsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill border border-white/15 px-5 py-3 text-[13px] font-semibold text-foreground-950 transition-colors duration-200 hover:border-primary-500/60"
        >
          <GoogleMark />
          Read on Google
        </a>
      </div>
    </div>
  );
}

interface SpotlightProps {
  items: Review[];
  active: Review;
  activeIndex: number;
  paused: boolean;
  running: boolean;
  onSelect: (index: number) => void;
  onStep: (delta: number) => void;
}

function Spotlight({ items, active, activeIndex, paused, running, onSelect, onStep }: SpotlightProps) {
  const touchStart = useRef<number | null>(null);

  const onKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onStep(1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onStep(-1);
    }
  };

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    touchStart.current = event.changedTouches[0]?.clientX ?? null;
  };

  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (start === null) return;
    const delta = (event.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(delta) < 50) return;
    onStep(delta < 0 ? 1 : -1);
  };

  return (
    <figure
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="relative flex flex-col overflow-hidden rounded-card border border-white/[0.08] bg-background-100 p-6 md:p-9"
    >
      <Stars />

      {/* all excerpts share one grid cell, so the card is as tall as the longest */}
      <div className="mt-5 grid flex-1 items-center">
        {items.map((review) => {
          const isActive = review.id === active.id;
          return (
            <blockquote
              key={review.id}
              aria-hidden={!isActive}
              className={`quote-fade headline [grid-area:1/1] text-[clamp(1.45rem,2.6vw,2.15rem)] leading-[1.08] text-foreground-950 ${
                isActive ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <Excerpt review={review} />
            </blockquote>
          );
        })}
      </div>

      <figcaption className="mt-7 flex items-center gap-3 border-t border-white/[0.08] pt-5">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-primary-500/15 font-display text-[15px] font-bold text-primary-500">
          {active.initials}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium text-foreground-950">{active.name}</span>
          <span className="block text-[12px] text-foreground-500">{active.role}</span>
        </span>
        {active.tag && (
          <span className="ml-auto whitespace-nowrap rounded-pill border border-white/[0.1] px-2.5 py-1 text-[11px] text-foreground-700">
            {active.tag}
          </span>
        )}
      </figcaption>

      <div className="mt-6 flex items-center gap-2.5">
        {items.map((review, i) => {
          const isActive = i === activeIndex;
          return (
            <button
              key={review.id}
              type="button"
              onClick={() => onSelect(i)}
              onKeyDown={onKey}
              aria-label={`Review from ${review.name}`}
              aria-pressed={isActive}
              className="flex h-6 w-8 cursor-pointer items-center"
            >
              <span className="block h-[3px] w-full overflow-hidden rounded-full bg-white/[0.14]">
                {isActive &&
                  (running ? (
                    <span
                      key={activeIndex}
                      className={`review-progress-fill block h-full w-full ${paused ? "is-paused" : ""}`}
                    />
                  ) : (
                    <span className="block h-full w-full bg-primary-500" />
                  ))}
              </span>
            </button>
          );
        })}

        <span className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => onStep(-1)}
            aria-label="Previous review"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 text-foreground-700 transition-colors duration-200 hover:border-primary-500/50 hover:text-primary-500"
          >
            <Icon name="ri-arrow-left-line" className="text-base" />
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            aria-label="Next review"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 text-foreground-700 transition-colors duration-200 hover:border-primary-500/50 hover:text-primary-500"
          >
            <Icon name="ri-arrow-right-line" className="text-base" />
          </button>
        </span>
      </div>

      {/* the full review stays readable for screen readers */}
      <p className="sr-only">{active.quote}</p>
    </figure>
  );
}

function PhraseStrip() {
  const row = (copy: number) =>
    reviewPhrases.map((p) => (
      <span key={`${copy}-${p.accent}`} className="review-phrase">
        {p.lead} <em className="not-italic text-primary-500">{p.accent}</em>
      </span>
    ));

  return (
    <div className="marquee mt-6 overflow-hidden border-y border-white/[0.08] py-4" aria-hidden="true">
      <div className="marquee-track review-strip flex w-max">
        {row(0)}
        {row(1)}
        {row(2)}
        {row(3)}
      </div>
    </div>
  );
}

export default function ReviewsSection() {
  const items = reviews.filter((r) => !r.placeholder);
  const count = Math.max(items.length, 1);

  const [index, setIndex] = useState(0);
  const [manual, setManual] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  /** how much of the current dwell time has already passed, in ms */
  const elapsed = useRef(0);

  // reduced motion: no auto-advance at all
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  const running = !manual && !reduced && items.length > 1;

  // dwell timer. Pausing freezes it where it is; resuming carries on from there.
  useEffect(() => {
    if (!running || paused) return undefined;

    const startedAt = performance.now() - elapsed.current;
    let frame = 0;

    const tick = (now: number) => {
      elapsed.current = now - startedAt;
      if (elapsed.current >= DURATION) {
        elapsed.current = 0;
        setIndex((current) => (current + 1) % count);
        return;
      }
      frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [running, paused, index, count]);

  const activeIndex = Math.min(index, items.length - 1);
  const active = items[activeIndex];

  const goTo = (next: number) => {
    elapsed.current = 0;
    setManual(true);
    setIndex(((next % count) + count) % count);
  };

  return (
    <section
      id="reviews"
      aria-label="Reviews"
      className="relative scroll-mt-24 overflow-hidden bg-background-50 py-16 md:py-24"
    >
      <StarLattice />
      <div className="content-shell relative z-10">
        <SectionHeading
          label="Reviews"
          title={
            <>
              From artists who&apos;ve <em>recorded here</em>
            </>
          }
        />

        <Reveal className="mt-12 lg:mt-14">
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={() => setPaused(false)}
            className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-5"
          >
            <ScorePanel />
            {active && (
              <Spotlight
                items={items}
                active={active}
                activeIndex={activeIndex}
                paused={paused}
                running={running}
                onSelect={goTo}
                onStep={(delta) => goTo(activeIndex + delta)}
              />
            )}
          </div>
          <PhraseStrip />
        </Reveal>
      </div>
    </section>
  );
}
