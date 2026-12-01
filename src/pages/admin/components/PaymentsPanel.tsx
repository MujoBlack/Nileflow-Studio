import { useState } from "react";
import type { AdminBooking } from "@/lib/adminApi";
import { Card, Empty, Stat, chf, ghostButton, isHold, isPaid, prettyDay, range, todayZurich } from "@/pages/admin/components/ui";

export default function PaymentsPanel({ bookings, onPaid }: {
  bookings: AdminBooking[];
  onPaid: (id: string, payment: "paid_cash" | "paid_twint") => Promise<void>;
}) {
  const today = todayZurich();
  const [month, setMonth] = useState(today.slice(0, 7));
  const customer = bookings.filter((b) => !isHold(b) && b.status !== "cancelled");
  const inMonth = customer.filter((b) => b.day.startsWith(month));
  const paid = inMonth.filter(isPaid);
  const cash = paid.filter((b) => b.payment === "paid_cash").reduce((s, b) => s + b.total_chf, 0);
  const twint = paid.filter((b) => b.payment === "paid_twint").reduce((s, b) => s + b.total_chf, 0);
  const owed = customer.filter((b) => b.day <= today && b.payment === "on_site").sort((a, b) => a.day.localeCompare(b.day));
  const expected = customer.filter((b) => b.day > today && b.payment === "on_site").reduce((s, b) => s + b.total_chf, 0);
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
        <Stat label="Collected" value={chf(cash + twint)} note={monthLabel(month)} tone="good" />
        <Stat label="Cash" value={chf(cash)} note={`${paid.filter((b) => b.payment === "paid_cash").length} sessions`} />
        <Stat label="TWINT" value={chf(twint)} note={`${paid.filter((b) => b.payment === "paid_twint").length} sessions`} />
        <Stat label="Still to collect" value={chf(owed.reduce((s, b) => s + b.total_chf, 0))} note={`plus ${chf(expected)} booked ahead`} tone={owed.length ? "warn" : "default"} />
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
      <p className="text-[11.5px] text-foreground-500">Nothing is charged online. These totals come from what the team marks as paid on each booking.</p>
    </div>
  );
}
