import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Icon from "@/components/base/Icon";
import {
  fetchBookings,
  isAdmin,
  adminName,
  loadSession,
  signIn,
  signOut,
  updateBooking,
} from "@/lib/adminApi";
import type { AdminBooking, AdminSession, BookingPayment, BookingStatus } from "@/lib/adminApi";

const inputClass =
  "mt-2 w-full box-border rounded-[10px] border border-white/[0.12] bg-background-100 px-3.5 py-3 text-sm text-foreground-950 placeholder:text-foreground-500 focus:border-primary-500 focus:outline-none";

const FILTERS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "requested", label: "To confirm" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

const STATUS_STYLE: Record<BookingStatus, string> = {
  requested: "border-amber-300/40 bg-amber-300/10 text-amber-200",
  confirmed: "border-primary-500/40 bg-primary-500/10 text-primary-500",
  completed: "border-white/15 bg-white/5 text-foreground-700",
  cancelled: "border-rose-400/40 bg-rose-400/10 text-rose-300",
};
const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: "To confirm",
  confirmed: "Confirmed",
  completed: "Done",
  cancelled: "Cancelled",
};
const PAYMENT_LABEL: Record<BookingPayment, string> = {
  on_site: "Pays at the studio",
  paid_cash: "Paid cash",
  paid_twint: "Paid TWINT",
  admin_hold: "Studio hold",
};

function todayZurich() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
}
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
function prettyDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function Login({ onSignedIn }: { onSignedIn: (s: AdminSession) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await signIn(email.trim(), password);
      if (!(await isAdmin(session))) {
        await signOut(session);
        throw new Error("This account doesn't have admin access.");
      }
      onSignedIn(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't sign in. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background-50 px-4">
      <div className="w-full max-w-[400px]">
        <h1 className="headline text-[clamp(1.8rem,4vw,2.4rem)] text-foreground-950">
          Studio <em>admin.</em>
        </h1>
        <p className="mt-3 text-[13px] leading-relaxed text-foreground-700">
          For the Nile Flow House team only.
        </p>
        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <div>
            <label htmlFor="admin-email" className="block text-[11px] uppercase tracking-[0.14em] text-foreground-600">
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="block text-[11px] uppercase tracking-[0.14em] text-foreground-600">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>
          {error && <p className="text-[13px] text-rose-400">{error}</p>}
          <button
            type="submit"
            disabled={busy || !email || !password}
            className="w-full cursor-pointer rounded-pill bg-primary-500 px-5 py-3.5 font-display text-[12px] uppercase tracking-[0.12em] text-background-50 transition-colors hover:bg-primary-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <a
          href="/"
          className="mt-8 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.14em] text-foreground-600 transition-colors hover:text-primary-500"
        >
          <Icon name="ri-arrow-left-line" className="text-sm" />
          Back to the site
        </a>
      </div>
    </div>
  );
}

function BookingCard({
  booking,
  onUpdate,
}: {
  booking: AdminBooking;
  onUpdate: (patch: Partial<Pick<AdminBooking, "status" | "payment">>) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const run = async (patch: Partial<Pick<AdminBooking, "status" | "payment">>) => {
    setBusy(true);
    try {
      await onUpdate(patch);
    } finally {
      setBusy(false);
      setConfirmCancel(false);
    }
  };
  const phoneDigits = booking.phone.replace(/\D/g, "");
  const btn =
    "cursor-pointer whitespace-nowrap rounded-pill border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition-colors disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <li className="rounded-card border border-white/[0.08] bg-background-100 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[15px] uppercase tracking-[0.04em] text-foreground-950">
            {prettyDay(booking.day)} · {hh(booking.start_hour)}–{hh(booking.start_hour + booking.hours)}
          </p>
          <p className="mt-1 text-[13px] text-foreground-700">
            {booking.session_name} · {booking.hours} h
            {booking.extras.length > 0 && ` · + ${booking.extras.join(", ")}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-pill border px-2.5 py-1 text-[10.5px] uppercase tracking-[0.12em] ${STATUS_STYLE[booking.status]}`}>
            {STATUS_LABEL[booking.status]}
          </span>
          <span className="font-display text-[15px] text-foreground-950">CHF {booking.total_chf}</span>
        </div>
      </div>

      <div className="mt-4 grid gap-x-6 gap-y-1.5 text-[13px] text-foreground-800 sm:grid-cols-2">
        <p>
          <span className="text-foreground-500">Name </span>
          {booking.name}
          {booking.first_time === "yes" && <span className="ml-2 text-[11px] text-primary-500">first time</span>}
        </p>
        <p className="truncate">
          <span className="text-foreground-500">Email </span>
          <a href={`mailto:${booking.email}`} className="hover:text-primary-500">{booking.email}</a>
        </p>
        <p>
          <span className="text-foreground-500">Phone </span>
          <a href={`tel:${booking.phone.replace(/\s/g, "")}`} className="hover:text-primary-500">{booking.phone}</a>
          {phoneDigits && (
            <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noreferrer" className="ml-2 text-primary-500">
              WhatsApp
            </a>
          )}
        </p>
        <p>
          <span className="text-foreground-500">Ref </span>
          {booking.ref} · <span className="text-foreground-600">{PAYMENT_LABEL[booking.payment]}</span>
        </p>
        {booking.project && (
          <p className="sm:col-span-2">
            <span className="text-foreground-500">Project </span>
            {booking.project}
          </p>
        )}
        {booking.notes && (
          <p className="whitespace-pre-line sm:col-span-2">
            <span className="text-foreground-500">Notes </span>
            {booking.notes}
          </p>
        )}
        <p className="text-[11.5px] text-foreground-500 sm:col-span-2">
          Booked {new Date(booking.created_at).toLocaleString("en-GB", { timeZone: "Europe/Zurich", dateStyle: "medium", timeStyle: "short" })}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.06] pt-4">
        {booking.status === "requested" && (
          <button type="button" disabled={busy} onClick={() => run({ status: "confirmed" })}
            className={`${btn} border-primary-500 bg-primary-500 text-background-50 hover:bg-primary-400`}>
            Confirm
          </button>
        )}
        {booking.status === "confirmed" && (
          <button type="button" disabled={busy} onClick={() => run({ status: "completed" })}
            className={`${btn} border-white/[0.15] text-foreground-800 hover:border-primary-500/60`}>
            Mark done
          </button>
        )}
        {booking.status !== "cancelled" && booking.payment === "on_site" && (
          <>
            <button type="button" disabled={busy} onClick={() => run({ payment: "paid_cash" })}
              className={`${btn} border-white/[0.15] text-foreground-800 hover:border-primary-500/60`}>
              Paid cash
            </button>
            <button type="button" disabled={busy} onClick={() => run({ payment: "paid_twint" })}
              className={`${btn} border-white/[0.15] text-foreground-800 hover:border-primary-500/60`}>
              Paid TWINT
            </button>
          </>
        )}
        {(booking.status === "requested" || booking.status === "confirmed") &&
          (confirmCancel ? (
            <>
              <button type="button" disabled={busy} onClick={() => run({ status: "cancelled" })}
                className={`${btn} border-rose-400 bg-rose-400/15 text-rose-200`}>
                Yes, cancel it
              </button>
              <button type="button" onClick={() => setConfirmCancel(false)}
                className={`${btn} border-white/[0.15] text-foreground-700`}>
                Keep
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => setConfirmCancel(true)}
              className={`${btn} border-white/[0.15] text-foreground-600 hover:border-rose-400/60 hover:text-rose-300`}>
              Cancel booking
            </button>
          ))}
      </div>
    </li>
  );
}

export default function Admin() {
  const [session, setSession] = useState<AdminSession | null>(() => loadSession());
  const [bookings, setBookings] = useState<AdminBooking[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [name, setName] = useState<string | null>(null);

  const load = useCallback(async (s: AdminSession) => {
    setError("");
    try {
      setBookings(await fetchBookings(s));
    } catch {
      setError("Couldn't load bookings. Sign in again if this keeps happening.");
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    isAdmin(session)
      .then((ok) => {
        if (!ok) return Promise.reject();
        adminName(session).then(setName).catch(() => setName(null));
        return load(session);
      })
      .catch(() => {
        signOut(session);
        setSession(null);
      });
  }, [session, load]);

  const today = todayZurich();
  const shown = useMemo(() => {
    const list = bookings ?? [];
    const live = (b: AdminBooking) => b.status === "requested" || b.status === "confirmed";
    switch (filter) {
      case "upcoming":
        return list.filter((b) => b.day >= today && live(b)).reverse();
      case "requested":
        return list.filter((b) => b.status === "requested").reverse();
      case "past":
        return list.filter((b) => b.day < today && b.status !== "cancelled");
      case "cancelled":
        return list.filter((b) => b.status === "cancelled");
      default:
        return list;
    }
  }, [bookings, filter, today]);

  const toConfirm = (bookings ?? []).filter((b) => b.status === "requested").length;

  if (!session) return <Login onSignedIn={setSession} />;

  const update = async (id: string, patch: Partial<Pick<AdminBooking, "status" | "payment">>) => {
    try {
      const row = await updateBooking(session, id, patch);
      setBookings((prev) => (prev ?? []).map((b) => (b.id === id ? row : b)));
    } catch {
      setError("That change didn't save. Refresh and try again.");
    }
  };

  return (
    <div className="min-h-screen bg-background-50">
      <div className="mx-auto w-full max-w-[1000px] px-5 py-8 md:px-8 lg:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-primary-500">Studio admin</p>
            <h1 className="headline mt-2 text-[clamp(1.6rem,3.4vw,2.3rem)] text-foreground-950">
              Real <em>bookings.</em>
            </h1>
            <p className="mt-2 text-[12px] text-foreground-600">Signed in as {name ?? session.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => load(session)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-white/[0.12] px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-foreground-700 transition-colors hover:bg-background-100">
              <Icon name="ri-refresh-line" className="text-sm" />
              Refresh
            </button>
            <button type="button" onClick={() => { signOut(session); setSession(null); setBookings(null); setName(null); }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-pill border border-white/[0.12] px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-foreground-700 transition-colors hover:bg-background-100">
              <Icon name="ri-logout-box-line" className="text-sm" />
              Sign out
            </button>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-2" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
              className={`cursor-pointer rounded-pill border px-4 py-2 text-[11.5px] uppercase tracking-[0.1em] transition-colors ${
                filter === f.id
                  ? "border-primary-500 bg-primary-500/[0.12] text-primary-500"
                  : "border-white/[0.12] text-foreground-700 hover:border-primary-500/50"
              }`}>
              {f.label}
              {f.id === "requested" && toConfirm > 0 && <span className="ml-1.5 text-amber-200">{toConfirm}</span>}
            </button>
          ))}
        </div>

        {error && <p className="mt-5 text-[13px] text-rose-400">{error}</p>}

        {bookings === null ? (
          <p className="mt-8 text-[13px] text-foreground-600">Loading bookings…</p>
        ) : shown.length === 0 ? (
          <p className="mt-8 rounded-card border border-white/[0.08] bg-background-100 p-8 text-center text-[13px] text-foreground-600">
            Nothing here yet.
          </p>
        ) : (
          <ul className="mt-6 space-y-3">
            {shown.map((b) => (
              <BookingCard key={b.id} booking={b} onUpdate={(patch) => update(b.id, patch)} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
