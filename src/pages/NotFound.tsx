import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import SiteLayout from "@/components/feature/SiteLayout";
import Button from "@/components/base/Button";
import Icon from "@/components/base/Icon";
import { scrollToSection } from "@/lib/scroll";
import { siteInfo } from "@/mocks/site";

/** Seeded so the waveform looks the same on every visit. */
function makeBars(count: number, fadeOut: boolean) {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => {
    const envelope = fadeOut ? 1 - i / count : 0.35 + 0.65 * (i / count);
    const h = Math.max(4, (0.15 + rnd() * 0.85) * envelope * 100);
    return { h: fadeOut ? Math.max(3, h * 0.25) : h, o: 0.55 + 0.45 * envelope };
  });
}

const links = [
  { label: "Sessions", hint: "Book by the hour, from CHF 40", short: "From CHF 40/h", hash: "sessions" },
  { label: "Packages", hint: "Per song, from CHF 150", short: "From CHF 150", hash: "packages" },
  { label: "Our work", hint: "Hear songs made here", short: "Songs made here", hash: "work" },
  { label: "Contact", hint: siteInfo.email, short: "Email the studio", hash: "contact" },
];

function Waveform({ bars, className }: { bars: number; className: string }) {
  const left = useMemo(() => makeBars(bars, false), [bars]);
  const right = useMemo(() => makeBars(bars, true), [bars]);
  return (
    <div className={`flex items-center gap-[3px] md:gap-1 ${className}`} aria-hidden="true">
      {left.map((b, i) => (
        <span
          key={`l${i}`}
          className={`nf-bar nf-bar-${i % 3} flex-1 rounded-[3px] bg-primary-500`}
          style={{
            height: `${b.h}%`,
            opacity: b.o,
            animationDelay: `${((i / left.length) * 0.6).toFixed(2)}s`,
          }}
        />
      ))}
      <span className="nf-line relative h-[2px] flex-[0_0_130px] bg-white/25 md:flex-[0_0_300px]">
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background-50 px-2 font-display text-[60px] font-extrabold leading-none text-foreground-950 md:px-6 md:text-[120px]">
          404
        </span>
      </span>
      {right.map((b, i) => (
        <span
          key={`r${i}`}
          className="flex-1 rounded-[3px] bg-background-400"
          style={{ height: `${b.h}%` }}
        />
      ))}
    </div>
  );
}

export default function NotFound() {
  const navigate = useNavigate();

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Page not found · Nile Flow House";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => {
      document.title = prevTitle;
      robots.remove();
    };
  }, []);

  const go = (hash: string) => {
    navigate("/");
    window.setTimeout(() => scrollToSection(hash), 90);
  };

  return (
    <SiteLayout hideMobileBook>
      <section className="content-shell pb-20 pt-28 md:pb-28 md:pt-36">
        <Waveform bars={14} className="h-[130px] md:hidden" />
        <Waveform bars={48} className="hidden h-[260px] md:flex" />

        <div className="mt-10 grid grid-cols-1 gap-10 md:mt-16 lg:grid-cols-2 lg:items-end lg:gap-20">
          <div>
            <span className="label-eyebrow block">Error 404 · Page not found</span>
            <h1 className="headline mt-4 text-[clamp(2.9rem,6vw,4.5rem)] text-foreground-950">
              Nothing on <em>this track.</em>
            </h1>
            <p className="mt-5 max-w-[30rem] text-base leading-relaxed text-foreground-800 md:text-[17px]">
              We couldn't find that page. It may have moved when we updated the site.
            </p>
            <Button to="/" size="lg" arrow className="mt-7 w-full sm:w-auto">
              Back to home
            </Button>
          </div>

          <nav aria-label="Helpful pages" className="grid grid-cols-2 gap-2.5 md:gap-3">
            {links.map((link) => (
              <button
                key={link.hash}
                type="button"
                onClick={() => go(link.hash)}
                className="group rounded-2xl border border-white/[0.08] bg-background-100 p-3.5 text-left transition-colors hover:border-primary-500/50 md:p-5"
              >
                <span className="flex items-center gap-1.5 font-display text-lg font-extrabold uppercase text-foreground-950 transition-colors group-hover:text-primary-500 md:text-[22px]">
                  {link.label}
                  <Icon name="ri-arrow-right-up-line" className="text-base" />
                </span>
                <span className="mt-1 block break-words text-[13px] text-foreground-700 md:text-sm">
                  <span className="md:hidden">{link.short}</span>
                  <span className="hidden md:inline">{link.hint}</span>
                </span>
              </button>
            ))}
          </nav>
        </div>
      </section>
    </SiteLayout>
  );
}
