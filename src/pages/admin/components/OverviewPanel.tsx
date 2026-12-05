import Icon from "@/components/base/Icon";
import type { AdminBooking, AdminQuote } from "@/lib/adminApi";
import { Card, Pill, addDays, chf, countsForMoney, hasEnded, hh, isHold, isLive, prettyDay, range, todayZurich } from "@/pages/admin/components/ui";

const order = (b: AdminBooking) => b.day + String(b.start_hour).padStart(2, "0");

/** Minutes from now until `hour:00` on `day`, Zurich time (negative once it has started). */
function minutesUntil(day: string, hour: number) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const now = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const [y, m, d] = day.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d, hour) - now) / 60_000);
}

function countdown(b: AdminBooking) {
  const mins = minutesUntil(b.day, b.start_hour);
  if (mins <= 0) return `Happening now · until ${hh(b.start_hour + b.hours)}`;
  const days = Math.floor(mins / 1440);
  if (days >= 2) return `In ${days} days`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `In ${h > 0 ? `${h} h ` : ""}${m} min`;
}

const waLink = (phone: string) => {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `41${digits.slice(1)}`; // Swiss number without country code
  return `https://wa.me/${digits}`;
};

/** Today: what needs you, the next session as a big card you can call from, then everything coming up by day. */
export default function OverviewPanel({ bookings, quotes, go, onOpen }: {
  bookings: AdminBooking[];
  quotes: AdminQuote[];
  go: (tab: string) => void;
  onOpen: (b: AdminBooking) => void;
}) {
  const today = todayZurich();
  const tomorrow = addDays(today, 1);
  const sum = (list: AdminBooking[]) => list.reduce((s, b) => s + Number(b.total_chf || 0), 0);

  const unpaid = bookings.filter((b) => countsForMoney(b) && hasEnded(b) && b.payment === "on_site");
  const newQuotes = quotes.filter((q) => q.status === "new");
  const coming = bookings.filter((b) => isLive(b) && !hasEnded(b)).sort((a, b) => order(a).localeCompare(order(b)));
  const next = coming.find((b) => !isHold(b));
  const rest = coming.filter((b) => b !== next);
  const sessions = coming.filter((b) => !isHold(b));
  const firstTimer = (b: AdminBooking) => /^y/i.test(b.first_time ?? "");

  const groupOf = (day: string) => (day === today ? "Today" : day === tomorrow ? "Tomorrow" : day <= addDays(today, 6) ? prettyDay(day, false) : "Later");
  const groups: [string, AdminBooking[]][] = [];
  for (const b of rest.slice(0, 12)) {
    const g = groupOf(b.day);
    const last = groups[groups.length - 1];
    if (last && last[0] === g) last[1].push(b);
    else groups.push([g, [b]]);
  }

  const needs = [
    newQuotes.length > 0 && { icon: "ri-mail-unread-line", text: `${newQuotes.length} new quote request${newQuotes.length > 1 ? "s" : ""}`, tab: "quotes" },
    unpaid.length > 0 && { icon: "ri-wallet-3-line", text: `${unpaid.length} finished session${unpaid.length > 1 ? "s" : ""} not marked as paid (${chf(sum(unpaid))})`, tab: "payments" },
  ].filter(Boolean) as { icon: string; text: string; tab: string }[];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-5">
        {next ? (
          <div className="rounded-card border border-primary-500/40 bg-gradient-to-br from-primary-500/[0.16] to-primary-500/[0.03] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10.5px] uppercase tracking-[0.16em] text-primary-500">Next up · {countdown(next)}</p>
              {firstTimer(next) && <Pill tone="teal">First time</Pill>}
            </div>
            <p className="mt-3 font-display text-[clamp(1.6rem,4vw,2.2rem)] font-bold uppercase leading-none text-foreground-950">{next.name}</p>
            <p className="mt-2 text-[13px] text-foreground-700">
              {next.session_name} · {next.day === today ? "Today" : next.day === tomorrow ? "Tomorrow" : prettyDay(next.day, false)} {range(next)} · {chf(Number(next.total_chf || 0))}
            </p>
            {next.project && <p className="mt-1 truncate text-[12px] text-foreground-600">{next.project}</p>}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {next.phone ? (
                <>
                  <a href={`tel:${next.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center justify-center gap-1.5 rounded-pill border border-white/[0.14] py-2.5 text-[11.5px] uppercase tracking-[0.1em] text-foreground-900 hover:bg-background-100">
                    <Icon name="ri-phone-line" className="text-sm" />Call
                  </a>
                  <a href={waLink(next.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-pill border border-white/[0.14] py-2.5 text-[11.5px] uppercase tracking-[0.1em] text-foreground-900 hover:bg-background-100">
                    <Icon name="ri-whatsapp-line" className="text-sm" />Chat
                  </a>
                </>
              ) : (
                <a href={`mailto:${next.email}`} className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-pill border border-white/[0.14] py-2.5 text-[11.5px] uppercase tracking-[0.1em] text-foreground-900 hover:bg-background-100">
                  <Icon name="ri-mail-line" className="text-sm" />Email
                </a>
              )}
              <button type="button" onClick={() => onOpen(next)} className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-primary-500 py-2.5 font-display text-[11.5px] uppercase tracking-[0.1em] text-background-50 hover:bg-primary-400">
                Open
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-card border border-white/[0.08] bg-background-100 p-6">
            <p className="text-[10.5px] uppercase tracking-[0.16em] text-primary-500">Next up</p>
            <p className="mt-3 font-display text-[22px] uppercase leading-none text-foreground-950">Nothing booked yet</p>
            <p className="mt-2 text-[13px] text-foreground-600">New bookings from the website show up here the moment they're made.</p>
          </div>
        )}

        {needs.length > 0 ? (
          <div className="rounded-card border border-amber-400/25 bg-amber-400/[0.05] p-4">
            <p className="text-[10.5px] uppercase tracking-[0.16em] text-amber-300">Needs you</p>
            <ul className="mt-2 divide-y divide-white/[0.06]">
              {needs.map((n) => (
                <li key={n.text}>
                  <button type="button" onClick={() => go(n.tab)} className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left text-[13.5px] text-foreground-950 hover:text-primary-500">
                    <Icon name={n.icon} className="text-base text-amber-300" />
                    <span className="flex-1">{n.text}</span>
                    <Icon name="ri-arrow-right-s-line" className="text-base text-foreground-600" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-card border border-primary-500/20 bg-primary-500/[0.05] p-4 text-[13.5px] text-foreground-800">
            <Icon name="ri-checkbox-circle-line" className="text-base text-primary-500" />
            All caught up. Nothing needs you right now.
          </div>
        )}
      </div>

      <Card title="Coming up" action={<span className="text-[11px] text-primary-500">{sessions.length} session{sessions.length === 1 ? "" : "s"} · {chf(sum(sessions))}</span>}>
        {groups.length === 0 ? (
          <p className="text-[13px] text-foreground-600">{next ? "Nothing else booked after this one." : "No upcoming sessions yet."}</p>
        ) : (
          <div className="space-y-4">
            {groups.map(([label, list]) => (
              <div key={label}>
                <p className="text-[10px] uppercase tracking-[0.16em] text-foreground-500">{label}</p>
                <ul className="mt-1 divide-y divide-white/[0.06]">
                  {list.map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => onOpen(b)} className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left hover:text-primary-500">
                        <span className={`h-8 w-1 shrink-0 rounded-full ${isHold(b) ? "bg-amber-400" : "bg-primary-500"}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-foreground-950">{isHold(b) ? b.project || "Studio hold" : b.name}</span>
                          <span className="block truncate text-[12px] text-foreground-600">
                            {label === "Later" ? `${prettyDay(b.day, false)} · ` : ""}{range(b)} · {isHold(b) ? `Hold by ${b.name}` : b.session_name}
                          </span>
                        </span>
                        <span className="shrink-0 text-[12px] text-foreground-700">{isHold(b) ? <Pill tone="amber">Hold</Pill> : chf(Number(b.total_chf || 0))}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {rest.length > 12 && (
              <button type="button" onClick={() => go("bookings")} className="cursor-pointer text-[11px] uppercase tracking-[0.12em] text-primary-500">
                See all {rest.length} in Bookings
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
