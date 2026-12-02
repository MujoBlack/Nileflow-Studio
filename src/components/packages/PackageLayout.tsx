import type { FormEvent, ReactNode } from "react";
import Icon from "@/components/base/Icon";
import PhoneField from "@/components/form/PhoneField";
import { siteInfo } from "@/mocks/site";
import { Field, FormSection, inputClass } from "@/components/packages/ui";
import type { Contact, SendStatus } from "@/components/packages/helpers";

export function ContactFields({
  n,
  idPrefix,
  value,
  onChange,
  errors,
  phoneLabel = "Phone",
  extra,
}: {
  n: string;
  idPrefix: string;
  value: Contact;
  onChange: (next: Contact) => void;
  errors: Record<string, string>;
  phoneLabel?: string;
  extra?: ReactNode;
}) {
  return (
    <FormSection n={n} title="Your details">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id={`${idPrefix}-name`} label="Name" error={errors.name}>
          <input
            id={`${idPrefix}-name`}
            type="text"
            autoComplete="name"
            placeholder="Your name or artist name"
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field id={`${idPrefix}-email`} label="Email" error={errors.email}>
          <input
            id={`${idPrefix}-email`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={value.email}
            onChange={(e) => onChange({ ...value, email: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field id={`${idPrefix}-phone`} label={phoneLabel} error={errors.phone}>
          <PhoneField
            id={`${idPrefix}-phone`}
            value={value.phone}
            onChange={(phone) => onChange({ ...value, phone })}
            inputClass={inputClass}
          />
        </Field>
        {extra}
      </div>
    </FormSection>
  );
}

interface PackageLayoutProps {
  intro: string;
  children: ReactNode;
  aside: ReactNode;
  /** Shown on the button and in the phone bar, e.g. "CHF 400". Leave out for custom offers. */
  total?: string;
  barLabel: string;
  cta: string;
  footnote: string;
  status: SendStatus;
  error: string;
  invalid: boolean;
  onSubmit: () => void;
}

/** Two-column form with a summary card; on phones the card goes on top and a bar holds the button. */
export default function PackageLayout({
  intro,
  children,
  aside,
  total,
  barLabel,
  cta,
  footnote,
  status,
  error,
  invalid,
  onSubmit,
}: PackageLayoutProps) {
  const handle = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  const sending = status === "sending";
  const button = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill bg-primary-500 font-display text-[12px] uppercase tracking-[0.12em] text-background-50 transition-colors duration-200 hover:bg-primary-400 disabled:cursor-wait disabled:opacity-70`;

  return (
    <form onSubmit={handle} noValidate>
      <div className="content-shell grid grid-cols-1 gap-8 py-6 pb-32 md:py-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14 lg:pb-16">
        <div className="flex min-w-0 flex-col gap-10">
          <p className="max-w-[560px] text-[15px] leading-relaxed text-foreground-700">{intro}</p>
          {children}

          {(invalid || (status === "error" && error)) && (
            <div
              role="alert"
              className="rounded-[10px] border border-accent-500/40 bg-accent-500/[0.08] px-4 py-3 text-[13px] text-accent-500"
            >
              {status === "error" && error ? (
                <>
                  {error} If it keeps happening, email{" "}
                  <a href={`mailto:${siteInfo.email}`} className="underline underline-offset-2">
                    {siteInfo.email}
                  </a>
                  .
                </>
              ) : (
                "A few answers are missing. They're marked above."
              )}
            </div>
          )}

          <div className="hidden flex-wrap items-center gap-4 lg:flex">
            <button type="submit" disabled={sending} className={`${button} px-6 py-3.5`}>
              {sending ? "Sending…" : total ? `${cta} · ${total}` : cta}
              <Icon name="ri-arrow-right-up-line" className="text-sm" />
            </button>
            <p className="text-[12px] text-foreground-600">{footnote}</p>
          </div>
        </div>

        <aside className="order-first lg:order-none">
          <div className="lg:sticky lg:top-28">{aside}</div>
        </aside>
      </div>

      {/* phone + tablet: total and button stay in reach */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-background-50/95 backdrop-blur-xl lg:hidden">
        <div className="content-shell flex items-center justify-between gap-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            <p className="truncate text-[11px] text-foreground-600">{barLabel}</p>
            {total ? (
              <p className="font-display text-[20px] leading-tight text-foreground-950">{total}</p>
            ) : (
              <p className="text-[12px] text-foreground-700">Free, no commitment</p>
            )}
          </div>
          <button type="submit" disabled={sending} className={`${button} min-h-[48px] px-5`}>
            {sending ? "Sending…" : cta}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Summary card frame used by every package. */
export function SummaryCard({
  icon,
  name,
  sub,
  featured = false,
  dashed = false,
  children,
}: {
  icon: string;
  name: string;
  sub?: string;
  featured?: boolean;
  dashed?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`overflow-hidden rounded-card border ${
        dashed ? "border-dashed border-white/20" : "border-white/[0.08] bg-background-100"
      }`}
    >
      <div
        className={`flex items-center gap-3 p-5 ${featured ? "bg-primary-500 text-background-50" : "pb-0"}`}
      >
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${
            featured ? "bg-black/10" : "bg-primary-500/[0.14] text-primary-500"
          }`}
        >
          <Icon name={icon} className="text-lg" />
        </span>
        <div className="min-w-0">
          <p className="headline text-[18px]">{name}</p>
          {sub && (
            <p className={`mt-1 text-[12px] ${featured ? "text-background-50/80" : "text-primary-500"}`}>{sub}</p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-4 p-5">{children}</div>
    </div>
  );
}

export function TotalRow({ label, total }: { label: string; total: string }) {
  return (
    <div className="flex items-baseline justify-between border-t border-white/[0.08] pt-3.5">
      <span className="text-[13px] text-foreground-600">{label}</span>
      <span className="font-display text-[26px] text-foreground-950">{total}</span>
    </div>
  );
}
