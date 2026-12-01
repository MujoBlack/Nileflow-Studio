import { useState } from "react";
import type { AdminBooking } from "@/lib/adminApi";
import { Card, Empty, Stat, chf, countsForMoney, ghostButton, hasEnded, isPaid, prettyDay, range, todayZurich } from "@/pages/admin/components/ui";

export default function PaymentsPanel({ bookings, onPaid }: {
  bookings: AdminBooking[];
  onPaid: (id: string, payment: "paid_cash" | "paid_twint") => Promise<void>;
}) {
  const today = todayZurich();
  const [month, setMonth] = useState(today.slice(0, 7));
  const customer = bookings.filter(countsForMoney);
  const sum = (list: AdminBooking[]) => list.reduce((s, b) => s + b.total_chf, 0);
  const inMonth = customer.filter((b) => b.day.startsWith(month));
  const paid = inMonth.filter(isPaid);
  const cash = sum(paid.filter((b) => b.payment === "paid_cash"));
  const twint = sum(paid.filter((b) => b.payment === "paid_twint"));
  const made = sum(inMonth.filter(hasEnded));
  const expected = sum(inMonth);
  const owed = customer.filter((b) => hasEnded(b) && b.payment === "on_site").sort((a, b) => a.day.localeCompare(b.day));
  const noShows = bookings.filter((b) => b.status === "no_show" && b.day.startsWith(month));
  const months = Array.from(new Set([today.slice(0, 7), ...customer.map((b) => b.day.slice(0, 7))])).sort().reverse();
  const monthLabel = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {months.slice(0, 6).map((m) => (
          <button key={m} type="button" onClick={() => setMonth(m)}
            className={`cursor-pointer rounded-pill border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] ${
              month === m ? "border-primary-500 bg-primary-500/[0.12] text-primary-500" : "border-white/[0.12] text-foreground-700"}`}>
            {monthLabel(m)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Made" value={chf(made)} note={`sessions done in ${monthLabel(month)}`} />
        <Stat label="Expected" value={chf(expected)} note={`everything booked in ${monthLabel(month)}`} />
        <Stat label="Collected" value={chf(cash + twint)} note={`${chf(cash)} cash · ${chf(twint)} TWINT`} tone="good" />
        <Stat label="Still to collect" value={chf(sum(owed))} note={`${owed.length} finished session${owed.length === 1 ? "" : "s"}${noShows.length ? ` · ${noShows.length} no-show${noShows.length === 1 ? "" : "s"}` : ""}`} tone={owed.length ? "warn" : "default"} />
      </div>

      <Card title="Waiting for payment">
        {owed.length === 0 ? (
          <p className="text-[13px] text-foreground-600">Every session so far is marked as paid.</p>
        ) : (
          <ul className="divide-y divide-white/[0.08]">
            {owed.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[13.5px] text-foreground-950">{b.name} · <span className="font-display">{chf(b.total_chf)}</span></p>
                  <p className="mt-0.5 text-[12px] text-foreground-600">{prettyDay(b.day)} · {range(b)} · {b.session_name} · {b.ref}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={ghostButton} onClick={() => onPaid(b.id, "paid_cash")}>Paid cash</button>
                  <button type="button" className={ghostButton} onClick={() => onPaid(b.id, "paid_twint")}>Paid TWINT</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Paid in ${monthLabel(month)}`}>
        {paid.length === 0 ? (
          <Empty>No payments recorded this month yet.</Empty>
        ) : (
          <ul className="divide-y divide-white/[0.08]">
            {paid.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                <span className="min-w-0 truncate text-foreground-800">{prettyDay(b.day, false)} · {b.name}</span>
                <span className="shrink-0 text-foreground-600">{b.payment === "paid_cash" ? "Cash" : "TWINT"} · <span className="font-display text-foreground-950">{chf(b.total_chf)}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="text-[11.5px] text-foreground-500">Made and expected update by themselves from the bookings: a session counts as made once its time is over. Collected is what the team marks as paid. Cancellations and no-shows never count.</p>
    </div>
  );
}
