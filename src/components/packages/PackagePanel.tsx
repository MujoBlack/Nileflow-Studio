import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import usePanelBehavior from "@/hooks/usePanelBehavior";
import Icon from "@/components/base/Icon";
import type { PackageId } from "@/lib/packages";
import FullSongForm from "@/components/packages/forms/FullSongForm";
import RecordMixForm from "@/components/packages/forms/RecordMixForm";
import MixMasterForm from "@/components/packages/forms/MixMasterForm";
import CustomForm from "@/components/packages/forms/CustomForm";

export interface PackageDone {
  kind: "booking" | "request";
  ref: string;
  title: string;
  lines: string[];
}

const HEADS: Record<PackageId, { eyebrow: string; title: ReactNode; label: string }> = {
  "full-song": {
    eyebrow: "Full Song Bundle · CHF 400 per song",
    title: (
      <>
        Let&apos;s make <em>your song</em>
      </>
    ),
    label: "Full Song Bundle",
  },
  "recording-mix": {
    eyebrow: "Recording + Mix/Master · CHF 200 per song",
    title: (
      <>
        Bring your beat, <em>we record you</em>
      </>
    ),
    label: "Recording + Mix/Master",
  },
  "mix-master": {
    eyebrow: "Mix/Master Bundle · CHF 150 per song",
    title: (
      <>
        Mix and master <em>your song</em>
      </>
    ),
    label: "Mix/Master Bundle",
  },
  custom: {
    eyebrow: "Something else · Custom offer",
    title: (
      <>
        Tell us <em>the idea</em>
      </>
    ),
    label: "Custom offer",
  },
};

interface PackagePanelProps {
  packageId: PackageId | null;
  onClose: () => void;
}

/** Full-screen panel with the form made for the package that was clicked. */
export default function PackagePanel({ packageId, onClose }: PackagePanelProps) {
  const open = packageId !== null;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [done, setDone] = useState<PackageDone | null>(null);

  usePanelBehavior(open, onClose, panelRef);

  // a fresh form every time a package opens
  useEffect(() => {
    setDone(null);
  }, [packageId]);

  useEffect(() => {
    if (done) scrollRef.current?.scrollTo({ top: 0 });
  }, [done]);

  if (!packageId) return null;
  const head = HEADS[packageId];

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={head.label}
      tabIndex={-1}
      className="panel-enter fixed inset-x-0 top-0 z-[100] h-[100dvh] bg-background-50 outline-none"
    >
      {/* Only this inner box scrolls. The panel itself stays put, so the phone total bar
          (position: fixed inside the animated panel) stays pinned to the bottom of the screen. */}
      <div ref={scrollRef} className="h-full overflow-y-auto overscroll-contain">
      <div className="sticky top-0 z-30 border-b border-white/[0.08] bg-background-50/95 backdrop-blur-xl">
        <div className="content-shell flex items-center justify-between gap-4 py-4">
          <div className="min-w-0">
            <p className="truncate text-[11px] uppercase tracking-[0.2em] text-primary-500">{head.eyebrow}</p>
            <h2 className="headline mt-1 text-[clamp(1.3rem,3vw,2.1rem)] text-foreground-950">{head.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 text-foreground-700 transition-colors duration-200 hover:bg-background-100 hover:text-foreground-950"
          >
            <Icon name="ri-close-line" className="text-xl" />
          </button>
        </div>
      </div>

      {done ? (
        <div className="content-shell py-14 md:py-20">
          <div className="mx-auto max-w-[560px] text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-500 text-background-50">
              <Icon name="ri-check-line" className="text-3xl" />
            </span>
            <h3 className="headline mt-6 text-[clamp(1.9rem,4.6vw,3rem)] text-foreground-950">{done.title}</h3>
            {done.ref && (
              <p className="mt-3 font-display text-[13px] uppercase tracking-[0.14em] text-primary-500">
                {done.kind === "booking" ? "Booking" : "Request"} {done.ref}
              </p>
            )}
            {done.lines.map((line) => (
              <p key={line} className="mt-4 text-sm leading-relaxed text-foreground-700">
                {line}
              </p>
            ))}
            <button
              type="button"
              onClick={onClose}
              className="mt-8 inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill bg-primary-500 px-6 py-3 font-display text-[12px] uppercase tracking-[0.12em] text-background-50 transition-colors duration-200 hover:bg-primary-400"
            >
              Back to the site
              <Icon name="ri-arrow-right-up-line" className="text-sm" />
            </button>
          </div>
        </div>
      ) : packageId === "full-song" ? (
        <FullSongForm key={packageId} onDone={setDone} />
      ) : packageId === "recording-mix" ? (
        <RecordMixForm key={packageId} onDone={setDone} />
      ) : packageId === "mix-master" ? (
        <MixMasterForm key={packageId} onDone={setDone} />
      ) : (
        <CustomForm key={packageId} onDone={setDone} />
      )}
      </div>
    </div>
  );
}
