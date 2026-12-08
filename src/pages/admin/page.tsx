import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/base/Icon";
import {
  adminName,
  blockContact,
  changePassword,
  createAdminBooking,
  deleteBooking,
  fetchAdmins,
  fetchBlocked,
  fetchBookings,
  fetchActivity,
  fetchQuotes,
  notifyTeam,
  inviteAdmin,
  isAdmin,
  loadSession,
  sessionFromLink,
  signOut,
  unblockContact,
  updateBooking,
  updateMyProfile,
  updateQuote,
} from "@/lib/adminApi";
import { Login, SetPasswordScreen } from "@/pages/admin/components/Auth";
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
import { countsForMoney, hasEnded, isHold, isLive } from "@/pages/admin/components/ui";

const TAB_GROUPS = [
  {
    label: "Studio",
    tabs: [
      { id: "overview", label: "Overview", icon: "ri-dashboard-line" },
      { id: "calendar", label: "Calendar", icon: "ri-calendar-2-line" },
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
      { id: "team", label: "Team and password", icon: "ri-team-line" },
      { id: "prices", label: "Prices and hours", icon: "ri-price-tag-3-line" },
    ],
  },
];
const TABS = [...TAB_GROUPS.flatMap((g) => g.tabs), { id: "reserve", label: "New booking or hold", icon: "ri-calendar-event-line" }];
/** Phone: the bottom bar holds these; everything else sits under "More". */
const BAR_TABS = ["overview", "calendar", "bookings"];
const MORE_TABS = TABS.filter((t) => t.id !== "reserve" && !BAR_TABS.includes(t.id));
type Tab = (typeof TABS)[number]["id"];

const HEADINGS: Record<string, [string, string]> = {
  overview: ["Today at", "the studio."],
  calendar: ["The", "month."],
  reserve: ["Hold the", "room."],
  bookings: ["All", "bookings."],
  quotes: ["Quote", "requests."],
  payments: ["Money", "in."],
  customers: ["Customers and", "bans."],
  team: ["Team and", "password."],
  prices: ["Rates and", "hours."],
};

/** Hold colour when an admin hasn't picked one: the studio's amber. */
export const DEFAULT_COLOR = "#f2c14e";

export default function Admin() {
  const [session, setSession] = useState<AdminSession | null>(() => loadSession());
  // opened from an email link (password reset, invite or sign-in link)
  const [link, setLink] = useState<{ session: AdminSession; type: string } | null>(null);
  const [linkError, setLinkError] = useState("");
  useEffect(() => {
    sessionFromLink().then((r) => {
      if (!r) return;
      if ("error" in r) setLinkError(r.error);
      else if (r.type === "recovery" || r.type === "invite") setLink(r);
      else setSession(r.session);
    });
  }, []);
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
  const [moreOpen, setMoreOpen] = useState(false);
  // re-render every minute so counts that depend on the clock (upcoming bookings) drop on their own
  const [, setMinute] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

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
    setMoreOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  };

  if (link) {
    return (
      <SetPasswordScreen session={link.session} invited={link.type === "invite"}
        onDone={() => { setSession(link.session); setLink(null); }} />
    );
  }
  if (!session) return <Login key={linkError} notice={linkError} onSignedIn={setSession} />;

  const profile = admins.find((a) => a.email.toLowerCase() === session.email.toLowerCase());
  const me = {
    name: profile?.name?.trim() || name || session.email.split("@")[0],
    email: session.email,
    color: profile?.color || DEFAULT_COLOR,
    phone: profile?.phone || "",
    role: profile?.role ?? "admin",
  };
  const colors: Record<string, string> = Object.fromEntries(admins.filter((a) => a.color).map((a) => [a.email.toLowerCase(), a.color as string]));
  const all = bookings ?? [];
  const newQuotes = quotes.filter((q) => q.status === "new").length;
  const owed = all.filter((b) => countsForMoney(b) && hasEnded(b) && b.payment === "on_site").length;
  // customer sessions still to come: goes down by one as soon as a session's time is over
  const upcoming = all.filter((b) => !isHold(b) && isLive(b) && !hasEnded(b)).length;
  const badge: Record<string, number> = { quotes: newQuotes, payments: owed, bookings: upcoming };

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
      const gone = all.find((b) => b.id === id);
      await deleteBooking(session, id);
      setBookings((prev) => (prev ?? []).filter((b) => b.id !== id));
      if (gone && hasEnded(gone) === false) notifyTeam(session, { event: "removed", booking: gone });
    } catch {
      setError("Couldn't remove that. Only the admin who made a hold can remove it.");
    }
  };
  const create = async (input: NewBooking) => {
    const row = await createAdminBooking(session, input);
    notifyTeam(session, { event: "added", id: row.id });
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
  const banFromBooking = async (b: AdminBooking, reason: string | null) => {
    try {
      await block({ email: b.email || null, phone: b.phone || null, reason });
    } catch {
      setError("Couldn't save the ban. They may already be banned.");
    }
  };
  const unblock = async (id: string) => {
    try {
      await unblockContact(session, id);
      setBlocked((prev) => prev.filter((b) => b.id !== id));
    } catch {
      setError("Couldn't unban. Refresh and try again.");
    }
  };
  const openBooking = (b: AdminBooking) => {
    go("bookings");
    setFocus(b.id);
  };
  const signOutNow = () => {
    signOut(session);
    setSession(null);
    setBookings(null);
    setName(null);
  };

  const [lead, accent] = HEADINGS[tab];
  const nextLive = all.filter((b) => isLive(b) && !hasEnded(b)).length;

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

          <div className="hidden px-3 pb-3 lg:block">
            <button type="button" onClick={() => { setPrefill(null); go("reserve"); }}
              className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill px-4 py-2.5 font-display text-[11px] uppercase tracking-[0.12em] transition-colors ${
                tab === "reserve" ? "bg-primary-400 text-background-50" : "bg-primary-500 text-background-50 hover:bg-primary-400"}`}>
              <Icon name="ri-add-line" className="text-sm" />
              New booking or hold
            </button>
          </div>

          <nav aria-label="Admin sections" className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:px-3 lg:pb-4">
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
                        <span title={item.id === "bookings" ? "Upcoming bookings" : undefined}
                          className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold ${
                            item.id === "bookings" ? "bg-primary-500/[0.18] text-primary-500" : "bg-amber-400 text-background-50"}`}>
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
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-[13px] text-background-50" style={{ background: me.color }}>
                {me.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-foreground-950">{me.name}</p>
                <button type="button" onClick={() => go("team")} className="cursor-pointer truncate text-[11px] text-foreground-600 hover:text-primary-500">Profile and password</button>
              </div>
              <button type="button" onClick={signOutNow} aria-label="Sign out"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-foreground-600 transition-colors hover:bg-background-100 hover:text-foreground-950">
                <Icon name="ri-logout-box-line" className="text-base" />
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 pb-32 pt-6 md:px-8 lg:py-10">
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
                {tab === "overview" && <OverviewPanel bookings={all} quotes={quotes} go={go} onOpen={openBooking} />}
                {tab === "calendar" && (
                  <CalendarPanel bookings={all} colors={colors}
                    onPick={(day, hour, hours) => { setPrefill({ day, hour, hours }); go("reserve"); }}
                    onOpen={openBooking} />
                )}
                {tab === "reserve" && <ReservePanel key={prefill ? `${prefill.day}-${prefill.hour}-${prefill.hours ?? 2}` : "new"} me={me} bookings={all} prefill={prefill} onCreate={create} />}
                {tab === "bookings" && (
                  <BookingsPanel me={session.email} bookings={all} blocked={blocked} onBan={banFromBooking} filter={filter} focus={focus}
                    setFilter={(f) => { setFilter(f); setFocus(null); }} onUpdate={update} onDelete={remove} />
                )}
                {tab === "quotes" && <QuotesPanel quotes={quotes} onStatus={setQuoteStatus} />}
                {tab === "payments" && <PaymentsPanel bookings={all} onPaid={(id, payment) => update(id, { payment })} />}
                {tab === "customers" && <CustomersPanel bookings={all} blocked={blocked} onBlock={block} onUnblock={unblock} />}
                {tab === "team" && (
                  <TeamPanel admins={admins} me={me}
                    onChangePassword={async (current, next) => { setSession(await changePassword(session.email, current, next)); }}
                    onSaveProfile={async (patch) => {
                      const row = await updateMyProfile(session, patch);
                      setAdmins((prev) => prev.map((a) => (a.email.toLowerCase() === row.email.toLowerCase() ? { ...a, ...row } : a)));
                    }}
                    loadActivity={() => fetchActivity(session)}
                    onInvite={async (input) => {
                      const res = await inviteAdmin(session, input);
                      setAdmins(await fetchAdmins(session));
                      return res;
                    }} />
                )}
                {tab === "prices" && <PricesPanel />}
              </>
            )}
          </div>
          {tab === "overview" && bookings !== null && nextLive === 0 && quotes.length === 0 && (
            <p className="mt-8 text-[12px] text-foreground-500">Bookings from the website show up here the moment they're made. This page refreshes itself every two minutes.</p>
          )}
        </main>
      </div>
      <PhoneTabBar tab={tab} badge={badge} moreOpen={moreOpen} setMoreOpen={setMoreOpen}
        go={go} onNew={() => { setPrefill(null); go("reserve"); }} onSignOut={signOutNow} me={me}
        bookings={all} quotes={quotes} onOpenBooking={openBooking} />
    </div>
  );
}

function PhoneTabBar({ tab, badge, moreOpen, setMoreOpen, go, onNew, onSignOut, me, bookings, quotes, onOpenBooking }: {
  tab: string;
  bookings: AdminBooking[];
  quotes: AdminQuote[];
  onOpenBooking: (b: AdminBooking) => void;
  badge: Record<string, number>;
  moreOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  go: (t: string) => void;
  onNew: () => void;
  onSignOut: () => void;
  me: { name: string; email: string; color: string };
}) {
  const moreCount = MORE_TABS.reduce((sum, t) => sum + (badge[t.id] ?? 0), 0);
  const inMore = MORE_TABS.some((t) => t.id === tab);
  const Count = ({ n, teal = false }: { n: number; teal?: boolean }) =>
    n > 0 ? (
      <span className={`absolute -top-1 left-[calc(50%+6px)] flex h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] font-semibold ${
        teal ? "bg-primary-500 text-background-50" : "bg-amber-400 text-background-50"}`}>{n}</span>
    ) : null;
  const item = (id: string, label: string, icon: string, active: boolean, onClick: () => void, n = 0) => (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined}
      className={`relative flex cursor-pointer flex-col items-center gap-1 py-1 text-[10.5px] transition-colors ${active ? "text-primary-500" : "text-foreground-600"}`}>
      <Icon name={icon} className="text-[21px] leading-none" />
      {label}
      <Count n={n} teal={id === "bookings"} />
    </button>
  );

  return (
    <div className="lg:hidden">
      {moreOpen && (
        <>
          <button type="button" aria-label="Close menu" onClick={() => setMoreOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-black/60" />
          <div role="dialog" aria-label="More sections"
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[22px] border-t border-white/[0.1] bg-background-100 px-4 pt-3"
            style={{ paddingBottom: "calc(88px + env(safe-area-inset-bottom, 0px))" }}>
            <span className="mx-auto mb-4 block h-1 w-9 shrink-0 rounded-full bg-white/[0.15]" />
            <MoreSearch bookings={bookings} quotes={quotes} onOpen={onOpenBooking} go={go} />
            <div className="mt-3 grid grid-cols-2 gap-2">
              {MORE_TABS.map((t) => (
                <button key={t.id} type="button" onClick={() => go(t.id)}
                  className={`relative flex cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-3 text-left text-[13px] transition-colors ${
                    tab === t.id ? "bg-primary-500/[0.12] text-primary-500" : "bg-background-50 text-foreground-900 hover:bg-background-200"}`}>
                  <Icon name={t.icon} className="text-lg" />
                  <span className="flex-1 leading-tight">{t.label}</span>
                  {badge[t.id] > 0 && (
                    <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-semibold text-background-50">{badge[t.id]}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="mt-4 flex shrink-0 items-center gap-3 border-t border-white/[0.08] pt-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-[13px] text-background-50" style={{ background: me.color }}>
                {me.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] text-foreground-950">{me.name}</p>
                <p className="truncate text-[11px] text-foreground-600">{me.email}</p>
              </div>
              <button type="button" onClick={onSignOut}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-pill border border-white/[0.12] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-foreground-700">
                <Icon name="ri-logout-box-line" className="text-sm" />
                Sign out
              </button>
            </div>
          </div>
        </>
      )}

      <nav aria-label="Admin sections"
        className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 items-end border-t border-white/[0.08] bg-background-100/95 px-2 pt-2 backdrop-blur"
        style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom, 0px))" }}>
        {item("overview", "Today", "ri-dashboard-line", tab === "overview" && !moreOpen, () => go("overview"))}
        {item("calendar", "Calendar", "ri-calendar-2-line", tab === "calendar" && !moreOpen, () => go("calendar"))}
        <div className="flex justify-center">
          <button type="button" onClick={onNew} aria-label="New booking or hold"
            className={`-mt-6 flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-full text-background-50 shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-colors ${
              tab === "reserve" ? "bg-primary-400" : "bg-primary-500 hover:bg-primary-400"}`}>
            <Icon name="ri-add-line" className="text-2xl" />
          </button>
        </div>
        {item("bookings", "Bookings", "ri-list-check-2", tab === "bookings" && !moreOpen, () => go("bookings"), badge.bookings ?? 0)}
        {item("more", "More", "ri-menu-line", inMore || moreOpen, () => setMoreOpen(!moreOpen), moreCount)}
      </nav>
    </div>
  );
}

/** More sheet search: type a name, email, phone or booking number and jump straight to it. */
function MoreSearch({ bookings, quotes, onOpen, go }: {
  bookings: AdminBooking[];
  quotes: AdminQuote[];
  onOpen: (b: AdminBooking) => void;
  go: (t: string) => void;
}) {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  const match = (...fields: (string | null | undefined)[]) =>
    fields.some((f) => f && f.toLowerCase().includes(term)) ||
    (digits.length >= 4 && fields.some((f) => f && f.replace(/\D/g, "").includes(digits)));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
  // one row per person: their next booking, or their latest one
  const people = new Map<string, { booking: AdminBooking; count: number }>();
  if (term.length >= 2) {
    const sorted = [...bookings].sort((a, b) => a.day.localeCompare(b.day));
    for (const b of sorted) {
      if (!match(b.name, b.email, b.phone, b.ref, b.project)) continue;
      const key = (b.email || b.name).toLowerCase();
      const seen = people.get(key);
      const better = !seen || (seen.booking.day < today && b.day >= today) || (seen.booking.day < today && b.day > seen.booking.day);
      people.set(key, { booking: better ? b : seen.booking, count: (seen?.count ?? 0) + 1 });
    }
  }
  const results = [...people.values()].slice(0, 5);
  const quoteHits = term.length >= 2 ? quotes.filter((x) => match(x.name, x.email, x.phone, x.ref)).slice(0, 2) : [];
  const when = (b: AdminBooking) => {
    const [y, m, d] = b.day.split("-").map(Number);
    const label = b.day === today ? "Today" : new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    return `${label} ${String(b.start_hour).padStart(2, "0")}:00`;
  };

  return (
    <div className="shrink-0">
      <label className="flex items-center gap-2.5 rounded-[12px] border border-white/[0.12] bg-background-50 px-3 focus-within:border-primary-500">
        <Icon name="ri-search-line" className="text-base text-primary-500" />
        <input type="text" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a customer, booking or quote"
          aria-label="Search customers, bookings and quotes" enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent py-3 text-[16px] text-foreground-950 placeholder:text-foreground-500 focus:outline-none" />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="cursor-pointer text-foreground-600">
            <Icon name="ri-close-line" className="text-base" />
          </button>
        )}
      </label>
      {term.length >= 2 && (
        <div className="mt-2 max-h-[38dvh] overflow-y-auto rounded-[12px] border border-white/[0.08] bg-background-50 px-3 py-1">
          {results.length === 0 && quoteHits.length === 0 && (
            <p className="py-3 text-[12.5px] text-foreground-600">Nothing found for "{q.trim()}".</p>
          )}
          {results.map(({ booking: b, count }) => (
            <button key={b.id} type="button" onClick={() => onOpen(b)}
              className="flex w-full cursor-pointer items-center gap-3 border-b border-white/[0.06] py-2.5 text-left last:border-b-0">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                b.payment === "admin_hold" ? "bg-amber-400/[0.18] text-amber-300" : "bg-primary-500/[0.16] text-primary-500"}`}>
                {b.name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-foreground-950">{b.name}</span>
                <span className="block truncate text-[11.5px] text-foreground-600">
                  {b.day >= today ? "Next: " : "Last: "}{when(b)} · {count} booking{count === 1 ? "" : "s"}
                </span>
              </span>
              <Icon name="ri-arrow-right-s-line" className="text-base text-foreground-500" />
            </button>
          ))}
          {quoteHits.map((x) => (
            <button key={x.id} type="button" onClick={() => go("quotes")}
              className="flex w-full cursor-pointer items-center gap-3 border-b border-white/[0.06] py-2.5 text-left last:border-b-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-foreground-700">
                <Icon name="ri-mail-line" className="text-sm" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-foreground-950">{x.name}</span>
                <span className="block truncate text-[11.5px] text-foreground-600">Quote {x.ref}{x.service ? ` · ${x.service}` : ""} · {x.status}</span>
              </span>
              <Icon name="ri-arrow-right-s-line" className="text-base text-foreground-500" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
