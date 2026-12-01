import Icon from "@/components/base/Icon";
import type { AdminBooking, AdminQuote } from "@/lib/adminApi";
import { Card, Pill, Stat, STATUS_LABEL, STATUS_TONE, chf, countsForMoney, hasEnded, isHold, isLive, isPaid, prettyDay, range, shownStatus, todayZurich } from "@/pages/admin/components/ui";

export default function OverviewPanel({ bookings, quotes, go }: {
  bookings: AdminBooking[];
  quotes: AdminQuote[];
  go: (tab: string) => void;
}) {
  const today = todayZurich();
  const month = today.slice(0, 7);
  const sum = (list: AdminBooking[]) => list.reduce((s, b) => s + b.total_chf, 0);

  // Money this month, worked out from the bookings themselves
  const thisMonth = bookings.filter((b) => countsForMoney(b) && b.day.startsWith(month));
  const made = sum(thisMonth.filter(hasEnded));
  const expected = sum(thisMonth);
  const collected = sum(thisMonth.filter(isPaid));
  const ahead = sum(thisMonth.filter((b) => !hasEnded(b)));

  const todays = bookings.filter((b) => b.day === today && (isLive(b) || b.status === "completed")).sort((a, b) => a.start_hour - b.start_hour);
  const unpaid = bookings.filter((b) => countsForMoney(b) && hasEnded(b) && b.payment === "on_site");
  const newQuotes = quotes.filter((q) => q.status === "new");
  const upcoming = bookings.filter((b) => isLive(b) && !hasEnded(b)).sort((a, b) => (a.day + String(a.start_hour).padStart(2, "0")).localeCompare(b.day + String(b.start_hour).padStart(2, "0"))).slice(0, 6);

  const needs = [
    newQuotes.length > 0 && { icon: "ri-mail-unread-line", text: `${newQuotes.length} new quote request${newQuotes.length > 1 ? "s" : ""}`, tab: "quotes" },
    unpaid.length > 0 && { icon: "ri-wallet-3-line", text: `${unpaid.length} finished session${unpaid.length > 1 ? "s" : ""} not marked as paid (${chf(sum(unpaid))})`, tab: "payments" },
  ].filter(Boolean) as { icon: string; text: string; tab: string }[];

  return (
    <div className="space-y-6">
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Made this month" value={chf(made)} note="sessions already done" onClick={() => go("payments")} />
        <Stat label="Expected this month" value={chf(expected)} note={`${chf(ahead)} still to come`} onClick={() => go("payments")} />
        <Stat label="Collected this month" value={chf(collected)} note={collected < made ? `${chf(made - collected)} not marked paid` : "cash and TWINT"} tone={collected < made ? "warn" : "good"} onClick={() => go("payments")} />
        <Stat label="Today" value={String(todays.filter((b) => !isHold(b)).length)} note={todays.length === 1 ? "session" : "sessions"} onClick={() => go("calendar")} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Today">
          {todays.length === 0 ? (
            <p className="text-[13px] text-foreground-600">Nothing booked today. The room is free.</p>
          ) : (
            <ul className="divide-y divide-white/[0.08]">
              {todays.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-foreground-950">{b.name}</p>
                    <p className="mt-0.5 text-[12px] text-foreground-600">{isHold(b) ? b.project || "Studio hold" : b.session_name} · {range(b)}</p>
                  </div>
                  {isHold(b) ? <Pill tone="amber">Hold</Pill> : <Pill tone={STATUS_TONE[shownStatus(b)]}>{STATUS_LABEL[shownStatus(b)]}</Pill>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Coming up" action={<button type="button" onClick={() => go("calendar")} className="cursor-pointer text-[11px] uppercase tracking-[0.12em] text-primary-500">Calendar</button>}>
          {upcoming.length === 0 ? (
            <p className="text-[13px] text-foreground-600">No upcoming sessions yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.08]">
              {upcoming.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-foreground-950">{b.name}</p>
                    <p className="mt-0.5 text-[12px] text-foreground-600">{prettyDay(b.day, false)} · {range(b)}</p>
                  </div>
                  <span className="shrink-0 text-[12px] text-foreground-700">{isHold(b) ? "Hold" : chf(b.total_chf)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
