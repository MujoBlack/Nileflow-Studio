import type { ReactNode } from "react";
import type { AdminBooking, BookingPayment, BookingStatus } from "@/lib/adminApi";

export function todayZurich() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
}
export const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const range = (b: Pick<AdminBooking, "start_hour" | "hours">) => `${hh(b.start_hour)}–${hh(b.start_hour + b.hours)}`;

export function prettyDay(iso: string, withYear = true) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

/** ISO day `n` days after `iso`. */
export function addDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
}
export function weekday(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

export const chf = (n: number) => `CHF ${n.toLocaleString("de-CH").replace(/’/g, "'")}`;

export const isLive = (b: AdminBooking) => b.status === "requested" || b.status === "confirmed";

/** Current hour in Zurich (0–23). */
export function hourZurich() {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
}
/** True once the session's last hour is over (Zurich time). */
export function hasEnded(b: Pick<AdminBooking, "day" | "start_hour" | "hours">) {
  const today = todayZurich();
  return b.day < today || (b.day === today && b.start_hour + b.hours <= hourZurich());
}
/** True once the session has started (used for the no-show button). */
export function hasStarted(b: Pick<AdminBooking, "day" | "start_hour">) {
  const today = todayZurich();
  return b.day < today || (b.day === today && b.start_hour <= hourZurich());
}
/** What the team sees: bookings are confirmed on arrival and turn "done" by themselves once the time is over. */
export function shownStatus(b: AdminBooking): BookingStatus {
  if (b.status === "cancelled" || b.status === "no_show" || b.status === "completed") return b.status;
  return hasEnded(b) ? "completed" : "confirmed";
}
/** Customer bookings that count towards money (not holds, cancellations or no-shows). */
export const countsForMoney = (b: AdminBooking) => !isHold(b) && b.status !== "cancelled" && b.status !== "no_show";
export const isHold = (b: AdminBooking) => b.payment === "admin_hold";
export const isPaid = (b: AdminBooking) => b.payment === "paid_cash" || b.payment === "paid_twint";

export const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: "Confirmed",
  confirmed: "Confirmed",
  completed: "Done",
  cancelled: "Cancelled",
  no_show: "No-show",
};
export const STATUS_TONE: Record<BookingStatus, PillTone> = {
  requested: "teal",
  confirmed: "teal",
  completed: "grey",
  cancelled: "red",
  no_show: "amber",
};
export const PAYMENT_LABEL: Record<BookingPayment, string> = {
  on_site: "Pays at the studio",
  paid_cash: "Paid cash",
  paid_twint: "Paid TWINT",
  admin_hold: "Studio hold",
};

export function Card({ title, action, children, className = "" }: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-card border border-white/[0.08] bg-background-100 p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && (
            <h2 className="font-display text-[11px] uppercase tracking-[0.16em] text-foreground-950">{title}</h2>
          )}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function Stat({ label, value, note, tone = "default", onClick }: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "good" | "warn";
  onClick?: () => void;
}) {
  const color = tone === "good" ? "text-primary-500" : tone === "warn" ? "text-amber-300" : "text-foreground-950";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`rounded-card border border-white/[0.08] bg-background-100 p-4 text-left ${onClick ? "cursor-pointer transition-colors hover:border-primary-500/40" : ""}`}
    >
      <p className="text-[10px] uppercase tracking-[0.16em] text-foreground-600">{label}</p>
      <p className={`mt-2 font-display text-2xl font-bold leading-none ${color}`}>{value}</p>
      {note && <p className="mt-1.5 text-[11.5px] text-foreground-600">{note}</p>}
    </Tag>
  );
}

const PILL_TONES = {
  teal: "bg-primary-500/[0.14] text-primary-500",
  red: "bg-rose-400/[0.14] text-rose-300",
  grey: "bg-white/[0.06] text-foreground-700",
  amber: "bg-amber-400/[0.14] text-amber-300",
};
export type PillTone = keyof typeof PILL_TONES;

export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-pill px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.08em] ${PILL_TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-white/[0.1] p-8 text-center text-[13px] text-foreground-600">
      {children}
    </div>
  );
}

export const inputClass =
  "mt-1.5 w-full box-border rounded-[10px] border border-white/[0.12] bg-background-50 px-3 py-2.5 text-[13px] text-foreground-950 placeholder:text-foreground-500 focus:border-primary-500 focus:outline-none";
export const labelClass = "block text-[10.5px] uppercase tracking-[0.14em] text-foreground-600";
export const primaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill bg-primary-500 px-4 py-2.5 font-display text-[11.5px] uppercase tracking-[0.12em] text-background-50 transition-colors hover:bg-primary-400 disabled:cursor-not-allowed disabled:opacity-40";
export const ghostButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill border border-white/[0.12] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-foreground-700 transition-colors hover:bg-background-200 disabled:cursor-not-allowed disabled:opacity-40";
