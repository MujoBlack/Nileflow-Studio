import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Icon from "@/components/base/Icon";
import {
  adminName,
  blockContact,
  createAdminBooking,
  deleteBooking,
  fetchAdmins,
  fetchBlocked,
  fetchBookings,
  fetchQuotes,
  isAdmin,
  loadSession,
  signIn,
  signOut,
  unblockContact,
  updateBooking,
  updateQuote,
} from "@/lib/adminApi";
import type { AdminBooking, AdminMember, AdminQuote, AdminSession, BlockedContact, NewBooking, QuoteStatus } from "@/lib/adminApi";
import OverviewPanel from "@/pages/admin/components/OverviewPanel";
import CalendarPanel from "@/pages/admin/components/CalendarPanel";
import ReservePanel from "@/pages/admin/components/ReservePanel";
import type { ReservePrefill } from "@/pages/admin/components/ReservePanel";
import BookingsPanel from "@/pages/admin/components/BookingsPanel";
import type { BookingFilter } from "@/pages/admin/components/BookingsPanel";
import type { BookingPatch } from "@/pages/admin/components/BookingCard";
import QuotesPanel from "@/pages/admin/components/QuotesPanel";
import PaymentsPanel from "@/pages/admin/components/PaymentsPanel";
import CustomersPanel from "@/pages/admin/components/CustomersPanel";
import TeamPanel from "@/pages/admin/components/TeamPanel";
import PricesPanel from "@/pages/admin/components/PricesPanel";
import { isHold, isLive, todayZurich } from "@/pages/admin/components/ui";

const inputClass =
  "mt-2 w-full box-border rounded-[10px] border border-white/[0.12] bg-background-100 px-3.5 py-3 text-sm text-foreground-950 placeholder:text-foreground-500 focus:border-primary-500 focus:outline-none";

const TAB_GROUPS = [
  {
    label: "Studio",
    tabs: [
      { id: "overview", label: "Overview", icon: "ri-dashboard-line" },
      { id: "calendar", label: "Calendar", icon: "ri-calendar-2-line" },
      { id: "reserve", label: "New booking or hold", icon: "ri-calendar-event-line" },
      { id: "bookings", label: "Bookings", icon: "ri-list-check-2" },
      { id: "quotes", label: "Quote requests", icon: "ri-mail-line" },
    ],
  },
  {
    label: "Money and people",
    tabs: [
      { id: "payments", label: "Payments", icon: "ri-wallet-3-line" },
      { id: "customers", label: "Customers and bans", icon: "ri-user-voice-line" },
    ],
  },
  {
    label: "Setup",
    tabs: [
      { id: "team", label: "Team", icon: "ri-team-line" },
      { id: "prices", label: "Prices and hours", icon: "ri-price-tag-3-line" },
    ],
  },
];
const TABS = TAB_GROUPS.flatMap((g) => g.tabs);
type Tab = (typeof TABS)[number]["id"];

const HEADINGS: Record<string, [string, string]> = {
  overview: ["Today at", "the studio."],
  calendar: ["The", "week."],
  reserve: ["Hold the", "room."],
  bookings: ["All", "bookings."],
  quotes: ["Quote", "requests."],
  payments: ["Money", "in."],
  customers: ["Customers and", "bans."],
  team: ["Who has", "access."],
  prices: ["Rates and", "hours."],
};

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


export default function Admin() {
  const [session, setSession] = useState<AdminSession | null>(() => loadSession());
  const [name, setName] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    return (TABS.some((x) => x.id === t) ? t : "overview") as Tab;
  });
  const [bookings, setBookings] = useState<AdminBooking[] | null>(null);
  const [quotes, setQuotes] = useState<AdminQuote[]>([]);
  const [blocked, setBlocked] = useState<BlockedContact[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<BookingFilter>("upcoming");
  const [focus, setFocus] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<ReservePrefill | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (s: AdminSession) => {
    setError("");
    setLoading(true);
    try {
      const [b, q, bl, ad] = await Promise.all([
        fetchBookings(s),
        fetchQuotes(s).catch(() => [] as AdminQuote[]),
        fetchBlocked(s).catch(() => [] as BlockedContact[]),
        fetchAdmins(s).catch(() => [] as AdminMember[]),
      ]);
      setBookings(b);
      setQuotes(q);
      setBlocked(bl);
      setAdmins(ad);
    } catch {
      setError("Couldn't load the studio data. Sign in again if this keeps happening.");
    } finally {
      setLoading(false);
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

  // refresh every two minutes while the tab is open, so new bookings show up on their own
  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") load(session);
    }, 120_000);
    return () => window.clearInterval(id);
  }, [session, load]);

  const go = (t: string) => {
    setTab(t as Tab);
    setFocus(null);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  };

  if (!session) return <Login onSignedIn={setSession} />;

  const me = { name: name ?? session.email.split("@")[0], email: session.email };
  const all = bookings ?? [];
  const toConfirm = all.filter((b) => b.status === "requested" && !isHold(b)).length;
  const newQuotes = quotes.filter((q) => q.status === "new").length;
  const today = todayZurich();
  const owed = all.filter((b) => !isHold(b) && b.status !== "cancelled" && b.day < today && b.payment === "on_site").length;
  const badge: Record<string, number> = { bookings: toConfirm, quotes: newQuotes, payments: owed };

  const replaceBooking = (row: AdminBooking) => setBookings((prev) => (prev ?? []).map((b) => (b.id === row.id ? row : b)));
  const update = async (id: string, patch: BookingPatch) => {
    try {
      replaceBooking(await updateBooking(session, id, patch));
    } catch {
      setError("That change didn't save. Refresh and try again.");
    }
  };
  const remove = async (id: string) => {
    try {
      await deleteBooking(session, id);
      setBookings((prev) => (prev ?? []).filter((b) => b.id !== id));
    } catch {
      setError("Couldn't remove that. Refresh and try again.");
    }
  };
  const create = async (input: NewBooking) => {
    const row = await createAdminBooking(session, input);
    setBookings((prev) => [row, ...(prev ?? [])].sort((a, b) => (b.day + String(b.start_hour).padStart(2, "0")).localeCompare(a.day + String(a.start_hour).padStart(2, "0"))));
    return row;
  };
  const setQuoteStatus = async (id: string, status: QuoteStatus) => {
    try {
      const row = await updateQuote(session, id, status);
      setQuotes((prev) => prev.map((q) => (q.id === id ? row : q)));
    } catch {
      setError("That change didn't save. Refresh and try again.");
    }
  };
  const block = async (input: { email: string | null; phone: string | null; reason: string | null }) => {
    const row = await blockContact(session, { ...input, blocked_by: me.name });
    setBlocked((prev) => [row, ...prev]);
  };
  const unblock = async (id: string) => {
    try {
      await unblockContact(session, id);
      setBlocked((prev) => prev.filter((b) => b.id !== id));
    } catch {
      setError("Couldn't unban. Refresh and try again.");
    }
  };
  const signOutNow = () => {
    signOut(session);
    setSession(null);
    setBookings(null);
    setName(null);
  };

  const [lead, accent] = HEADINGS[tab];
  const nextLive = all.filter((b) => isLive(b) && b.day >= today).length;

  return (
    <div className="min-h-screen bg-background-50">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col lg:flex-row">
        <aside className="shrink-0 border-b border-white/[0.08] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[252px] lg:flex-col lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-2.5 px-5 py-5">
            <a href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-background-100">
                <Icon name="ri-water-flash-line" className="text-sm text-primary-500" />
              </span>
              <span className="font-heading text-[14px] font-semibold text-foreground-950">Studio admin</span>
            </a>
            <button type="button" onClick={signOutNow} aria-label="Sign out"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-foreground-600 hover:bg-background-100 hover:text-foreground-950 lg:hidden">
              <Icon name="ri-logout-box-line" className="text-base" />
            </button>
          </div>

          <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pb-4">
            {TAB_GROUPS.map((group) => (
              <div key={group.label} className="contents lg:mb-3 lg:block">
                <p className="hidden px-3 pb-1.5 pt-2 text-[9.5px] uppercase tracking-[0.18em] text-foreground-500 lg:block">{group.label}</p>
                {group.tabs.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button key={item.id} type="button" onClick={() => go(item.id)} aria-current={active ? "page" : undefined}
                      className={`flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 py-2.5 text-[13px] transition-colors duration-200 lg:w-full ${
                        active ? "bg-primary-500/[0.12] text-primary-500" : "text-foreground-700 hover:bg-background-100 hover:text-foreground-950"}`}>
                      <Icon name={item.icon} className="text-base" />
                      <span className="flex-1 text-left">{item.label}</span>
                      {badge[item.id] > 0 && (
                        <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-semibold text-background-50">
                          {badge[item.id]}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="hidden border-t border-white/[0.08] px-4 py-4 lg:block">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-500/[0.14] font-display text-[13px] text-primary-500">
                {me.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-foreground-950">{me.name}</p>
                <p className="truncate text-[11px] text-foreground-600">{session.email}</p>
              </div>
              <button type="button" onClick={signOutNow} aria-label="Sign out"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-foreground-600 transition-colors hover:bg-background-100 hover:text-foreground-950">
                <Icon name="ri-logout-box-line" className="text-base" />
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 py-8 md:px-8 lg:py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-primary-500">
                {tab === "overview" ? `Hi ${me.name}` : TABS.find((t) => t.id === tab)?.label}
              </p>
              <h1 className="headline mt-2 text-[clamp(1.6rem,3.4vw,2.3rem)] text-foreground-950">
                {lead} <em>{accent}</em>
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {tab !== "reserve" && (
                <button type="button" onClick={() => { setPrefill(null); go("reserve"); }}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-pill bg-primary-500 px-4 py-2 font-display text-[11px] uppercase tracking-[0.12em] text-background-50 transition-colors hover:bg-primary-400">
                  <Icon name="ri-add-line" className="text-sm" />
                  New booking or hold
                </button>
              )}
              <button type="button" onClick={() => load(session)} disabled={loading}
                className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-pill border border-white/[0.12] px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-foreground-700 transition-colors hover:bg-background-100 disabled:opacity-50">
                <Icon name="ri-refresh-line" className={`text-sm ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {error && <p className="mt-5 rounded-[10px] bg-rose-400/[0.08] px-3 py-2.5 text-[13px] text-rose-300">{error}</p>}

          <div className="mt-7">
            {bookings === null ? (
              <p className="text-[13px] text-foreground-600">Loading the studio…</p>
            ) : (
              <>
                {tab === "overview" && <OverviewPanel bookings={all} quotes={quotes} go={go} />}
                {tab === "calendar" && (
                  <CalendarPanel bookings={all}
                    onPick={(day, hour) => { setPrefill({ day, hour }); go("reserve"); }}
                    onOpen={(b) => { go("bookings"); setFocus(b.id); }} />
                )}
                {tab === "reserve" && <ReservePanel key={prefill ? `${prefill.day}-${prefill.hour}` : "new"} me={me} bookings={all} prefill={prefill} onCreate={create} />}
                {tab === "bookings" && (
                  <BookingsPanel bookings={all} filter={filter} focus={focus}
                    setFilter={(f) => { setFilter(f); setFocus(null); }} onUpdate={update} onDelete={remove} />
                )}
                {tab === "quotes" && <QuotesPanel quotes={quotes} onStatus={setQuoteStatus} />}
                {tab === "payments" && <PaymentsPanel bookings={all} onPaid={(id, payment) => update(id, { payment })} />}
                {tab === "customers" && <CustomersPanel bookings={all} blocked={blocked} onBlock={block} onUnblock={unblock} />}
                {tab === "team" && <TeamPanel admins={admins} me={session.email} />}
                {tab === "prices" && <PricesPanel />}
              </>
            )}
          </div>
          {tab === "overview" && bookings !== null && nextLive === 0 && quotes.length === 0 && (
            <p className="mt-8 text-[12px] text-foreground-500">Bookings from the website show up here the moment they're made. This page refreshes itself every two minutes.</p>
          )}
        </main>
      </div>
    </div>
  );
}
