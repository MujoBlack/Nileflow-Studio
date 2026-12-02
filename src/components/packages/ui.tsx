import type { ReactNode } from "react";

export const inputClass =
  "w-full box-border rounded-[10px] border border-white/[0.12] bg-background-100 px-3.5 py-3 text-sm text-foreground-950 placeholder:text-foreground-500 transition-colors duration-200 focus:border-primary-500 focus:outline-none";

export const labelClass = "block text-[11px] uppercase tracking-[0.14em] text-foreground-600";

/** A numbered step of a package form. */
export function FormSection({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-baseline gap-3 border-b border-white/[0.08] pb-2.5">
        <span className="font-display text-[13px] text-primary-500">{n}</span>
        <h3 className="headline text-[20px] text-foreground-950">{title}</h3>
      </div>
      {children}
    </section>
  );
}

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className={labelClass}>
        {children}
      </label>
    );
  }
  return <p className={labelClass}>{children}</p>;
}

/** Field wrapper: label, control, optional error. */
export function Field({
  id,
  label,
  error,
  className = "",
  children,
}: {
  id?: string;
  label: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="mt-2">{children}</div>
      {error && <p className="mt-1.5 text-[12.5px] text-accent-500">{error}</p>}
    </div>
  );
}

/** Pill buttons. Single choice when `value` is a string, several when it is a string[]. */
export function Chips({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: string[];
  value: string | string[];
  onChange: (next: string | string[]) => void;
  error?: string;
}) {
  const multi = Array.isArray(value);
  return (
    <div role="group" aria-label={label}>
      <FieldLabel>{label}</FieldLabel>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const on = multi ? value.includes(option) : value === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange(
                  multi ? (on ? value.filter((v) => v !== option) : [...value, option]) : option,
                )
              }
              className={`min-h-[40px] cursor-pointer rounded-pill border px-4 text-[13px] font-medium transition-colors duration-150 ${
                on
                  ? "border-primary-500 bg-primary-500 text-background-50"
                  : "border-white/[0.14] text-foreground-800 hover:border-primary-500/50"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-[12.5px] text-accent-500">{error}</p>}
    </div>
  );
}

/** Bigger choice cards with a short explanation under each option. */
export function ChoiceCards({
  label,
  options,
  value,
  onChange,
  columns = "sm:grid-cols-3",
}: {
  label: string;
  options: Array<{ value: string; hint: string }>;
  value: string | string[];
  onChange: (next: string | string[]) => void;
  columns?: string;
}) {
  const multi = Array.isArray(value);
  return (
    <div role="group" aria-label={label}>
      <FieldLabel>{label}</FieldLabel>
      <div className={`mt-2 grid grid-cols-1 gap-2 ${columns}`}>
        {options.map((option) => {
          const on = multi ? value.includes(option.value) : value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange(
                  multi
                    ? on
                      ? value.filter((v) => v !== option.value)
                      : [...value, option.value]
                    : option.value,
                )
              }
              className={`flex min-h-[68px] cursor-pointer flex-col gap-1 rounded-[12px] border px-4 py-3 text-left transition-colors duration-150 ${
                on
                  ? "border-primary-500 bg-primary-500/[0.12]"
                  : "border-white/[0.12] bg-background-100 hover:border-primary-500/50"
              }`}
            >
              <span className="font-display text-[15px] uppercase text-foreground-950">{option.value}</span>
              <span className="text-[12px] leading-snug text-foreground-700">{option.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SongStepper({
  value,
  onChange,
  max = 10,
}: {
  value: number;
  onChange: (n: number) => void;
  max?: number;
}) {
  const btn =
    "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/[0.14] bg-background-100 text-xl text-foreground-950 transition-colors hover:border-primary-500/50 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div>
      <FieldLabel>How many songs?</FieldLabel>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" aria-label="One song less" className={btn} disabled={value <= 1} onClick={() => onChange(value - 1)}>
          −
        </button>
        <span className="min-w-[96px] text-center font-display text-[22px] uppercase text-foreground-950" aria-live="polite">
          {value === 1 ? "1 song" : `${value} songs`}
        </span>
        <button type="button" aria-label="One song more" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

/** Numbered "how it goes" list for the summary card. */
export function StepsList({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((line, i) => (
        <li key={line} className="flex gap-3 text-[13px] leading-snug text-foreground-800">
          <span className="font-display text-[12px] text-primary-500">{String(i + 1).padStart(2, "0")}</span>
          {line}
        </li>
      ))}
    </ol>
  );
}
