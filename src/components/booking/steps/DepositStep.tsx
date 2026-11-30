import {
  findSession,
  formatCHF,
  formatRange,
  priceBreakdown,
} from "@/lib/booking";
import type { BookingDraft } from "@/lib/booking";
import { prettyDate } from "@/components/booking/BookingSummary";
import Icon from "@/components/base/Icon";

interface DepositStepProps {
  draft: BookingDraft;
  processing: boolean;
  total: number;
  error?: string;
  onPay: (method: string) => void;
}

/**
 * No online payment: the request is sent to the studio, who confirm the slot.
 * The customer pays at the studio in cash or by TWINT.
 */
export default function DepositStep({ draft, processing, total, error, onPay }: DepositStepProps) {
  const session = findSession(draft.sessionId);
  const price = priceBreakdown(session.rate, draft.hours, draft.extras);

  return (
    <div>
      <h3 className="headline text-[clamp(1.5rem,3.2vw,2.2rem)] text-foreground-950">
        Check and <em>send.</em>
      </h3>
      <p className="mt-3 max-w-[560px] text-sm leading-relaxed text-foreground-700">
        Send us your request and we&apos;ll confirm the slot by email, usually within a day.
        Nothing is paid online: you pay at the studio after your session, in cash or by TWINT.
      </p>

      <div className="mt-7 overflow-hidden rounded-card border border-white/[0.08]">
        <dl className="divide-y divide-white/[0.08]">
          <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-foreground-600">Session</dt>
            <dd className="text-sm text-foreground-950">{session.name}</dd>
          </div>
          <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-foreground-600">When</dt>
            <dd className="text-sm text-foreground-950">
              {prettyDate(draft.date)}
              {draft.startHour !== null && ` · ${formatRange(draft.startHour, draft.hours)}`}
            </dd>
          </div>
          <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-foreground-600">Name</dt>
            <dd className="text-sm text-foreground-950">
              {draft.name || "—"}
              {draft.project && (
                <span className="block text-[12px] text-foreground-600">{draft.project}</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-foreground-600">Contact</dt>
            <dd className="text-sm text-foreground-950">
              {draft.email || "—"}
              <span className="block text-[12px] text-foreground-600">{draft.phone}</span>
            </dd>
          </div>
        </dl>

        <div className="border-t border-white/[0.08] bg-background-100 px-4 py-4">
          <div className="flex justify-between gap-4 text-[12.5px]">
            <span className="text-foreground-600">
              {draft.hours}h × {formatCHF(session.rate)}
            </span>
            <span className="text-foreground-900">{formatCHF(price.base)}</span>
          </div>
          {price.extras > 0 && (
            <div className="mt-1.5 flex justify-between gap-4 text-[12.5px]">
              <span className="text-foreground-600">Extras</span>
              <span className="text-foreground-900">{formatCHF(price.extras)}</span>
            </div>
          )}
          <div className="mt-3 flex items-end justify-between gap-4 border-t border-white/[0.08] pt-3">
            <span className="text-[11px] uppercase tracking-[0.14em] text-foreground-600">
              Total
            </span>
            <span className="font-display text-lg font-bold text-foreground-950">
              {formatCHF(total)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-card border border-white/[0.08] bg-background-100 p-4">
        <p className="flex items-start gap-2.5 text-[12px] leading-relaxed text-foreground-600">
          <Icon name="ri-information-line" className="mt-0.5 text-sm text-primary-500" />
          Nothing is charged now. Pay at the studio in cash or by TWINT.
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-card border border-red-400/30 bg-red-500/[0.08] p-4 text-[12.5px] leading-relaxed text-foreground-900">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => onPay("request")}
        disabled={processing}
        className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill bg-primary-500 px-6 py-4 font-display text-[13px] uppercase tracking-[0.12em] text-background-50 transition-colors duration-200 hover:bg-primary-400 disabled:cursor-wait disabled:opacity-70 sm:w-auto"
      >
        {processing ? (
          <>
            <Icon name="ri-loader-4-line" className="animate-spin text-base" />
            Sending…
          </>
        ) : (
          <>
            Send booking request
            <Icon name="ri-send-plane-line" className="text-base" />
          </>
        )}
      </button>
    </div>
  );
}