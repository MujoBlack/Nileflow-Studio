import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import Icon from "@/components/base/Icon";
import type { AdminBooking, BlockedContact } from "@/lib/adminApi";
import { Card, Empty, Pill, chf, ghostButton, inputClass, isHold, isPaid, labelClass, prettyDay, primaryButton } from "@/pages/admin/components/ui";

interface Customer {
  key: string;
  name: string;
  email: string;
  phone: string;
  sessions: number;
  spent: number;
  last: string;
  cancelled: number;
  noShows: number;
}

export default function CustomersPanel({ bookings, blocked, onBlock, onUnblock }: {
  bookings: AdminBooking[];
  blocked: BlockedContact[];
  onBlock: (input: { email: string | null; phone: string | null; reason: string | null }) => Promise<void>;
  onUnblock: (id: string) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [banning, setBanning] = useState<Customer | null>(null);
  const [reason, setReason] = useState("");
  const [manual, setManual] = useState({ email: "", phone: "" });
  const [error, setError] = useState("");

  const customers = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const b of bookings) {
      if (isHold(b)) continue;
      const key = b.email.toLowerCase();
      const c = map.get(key) ?? { key, name: b.name, email: b.email, phone: b.phone, sessions: 0, spent: 0, last: b.day, cancelled: 0, noShows: 0 };
      if (b.status === "cancelled") c.cancelled += 1;
      else if (b.status === "no_show") c.noShows += 1;
      else c.sessions += 1;
      if (isPaid(b)) c.spent += b.total_chf;
      if (b.day > c.last) { c.last = b.day; c.name = b.name; c.phone = b.phone || c.phone; }
      map.set(key, c);
    }
    return [...map.values()].sort((a, b) => b.last.localeCompare(a.last));
  }, [bookings]);

  const banOf = (c: Customer) =>
    blocked.find((x) => (x.email && x.email.toLowerCase() === c.key) || (x.phone && c.phone && x.phone.replace(/\D/g, "") === c.phone.replace(/\D/g, "")));
  const isBlocked = (c: Customer) => Boolean(banOf(c));
  const term = q.trim().toLowerCase();
  const shown = term ? customers.filter((c) => [c.name, c.email, c.phone].some((v) => v.toLowerCase().includes(term))) : customers;

  const ban = async (input: { email: string | null; phone: string | null }) => {
    setError("");
    try {
      await onBlock({ ...input, reason: reason.trim() || null });
      setBanning(null); setReason(""); setManual({ email: "", phone: "" });
    } catch {
      setError("Couldn't save the ban. That email may already be banned.");
    }
  };
  const submitManual = (e: FormEvent) => {
    e.preventDefault();
    if (!manual.email.trim() && !manual.phone.trim()) return setError("Add an email or a phone number.");
    ban({ email: manual.email.trim() || null, phone: manual.phone.trim() || null });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
      <div>
        <div className="relative w-full sm:w-72">
          <Icon name="ri-search-line" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-foreground-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" className={`${inputClass} mt-0 pl-8`} />
        </div>
        <div className="mt-4">
          {shown.length === 0 ? (
            <Empty>Customers appear here after their first booking.</Empty>
          ) : (
            <ul className="space-y-2.5">
              {shown.map((c) => (
                <li key={c.key} className="rounded-card border border-white/[0.08] bg-background-100 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-foreground-950">
                        {c.name}
                        {isBlocked(c) && <Pill tone="red">Banned</Pill>}
                        {!isBlocked(c) && c.sessions >= 3 && <Pill tone="teal">Regular</Pill>}
                        {c.noShows > 0 && <Pill tone="amber">{c.noShows} no-show{c.noShows === 1 ? "" : "s"}</Pill>}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-foreground-600">{c.email}{c.phone && ` · ${c.phone}`}</p>
                      <p className="mt-0.5 text-[12px] text-foreground-600">
                        {c.sessions} booking{c.sessions === 1 ? "" : "s"} · {chf(c.spent)} paid · last {prettyDay(c.last, false)}{c.cancelled > 0 && ` · ${c.cancelled} cancelled`}
                      </p>
                      {banOf(c)?.reason && <p className="mt-1 text-[12px] italic text-rose-300/80">{banOf(c)?.reason}</p>}
                    </div>
                    {isBlocked(c) ? (
                      <button type="button" onClick={() => { const x = banOf(c); if (x) onUnblock(x.id); }} className={`${ghostButton} shrink-0`}>Lift ban</button>
                    ) : banning?.key !== c.key && (
                      <button type="button" onClick={() => setBanning(c)} className={`${ghostButton} shrink-0 hover:border-rose-400/60 hover:text-rose-300`}>
                        <Icon name="ri-forbid-line" className="text-xs" />Ban
                      </button>
                    )}
                  </div>
                  {banning?.key === c.key ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (only the team sees it)" className={`${inputClass} mt-0 flex-1`} />
                      <button type="button" onClick={() => ban({ email: c.email, phone: c.phone || null })} className="cursor-pointer rounded-pill border border-rose-400 bg-rose-400/15 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] text-rose-200">Ban</button>
                      <button type="button" onClick={() => setBanning(null)} className={ghostButton}>Cancel</button>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
                      <a href={`mailto:${c.email}`} className={ghostButton}>Email</a>
                      {c.phone && <a href={`https://wa.me/${c.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className={ghostButton}>WhatsApp</a>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <Card title={`Banned (${blocked.length})`}>
          {blocked.length === 0 ? (
            <p className="text-[13px] text-foreground-600">Nobody is banned.</p>
          ) : (
            <ul className="divide-y divide-white/[0.08]">
              {blocked.map((b) => (
                <li key={b.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0 text-[12.5px]">
                    <p className="truncate text-foreground-950">{b.email || b.phone}</p>
                    {b.email && b.phone && <p className="text-foreground-600">{b.phone}</p>}
                    {b.reason && <p className="text-foreground-600">{b.reason}</p>}
                    <p className="text-[11px] text-foreground-500">by {b.blocked_by || "team"}</p>
                  </div>
                  <button type="button" onClick={() => onUnblock(b.id)} className={ghostButton}>Lift ban</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Ban someone new">
          <form onSubmit={submitManual} className="space-y-3">
            <label className="block"><span className={labelClass}>Email</span>
              <input type="email" value={manual.email} onChange={(e) => setManual({ ...manual, email: e.target.value })} className={inputClass} />
            </label>
            <label className="block"><span className={labelClass}>Phone</span>
              <input value={manual.phone} onChange={(e) => setManual({ ...manual, phone: e.target.value })} className={inputClass} placeholder="+41 …" />
            </label>
            <label className="block"><span className={labelClass}>Reason</span>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
            </label>
            {error && <p className="text-[12.5px] text-rose-400">{error}</p>}
            <button type="submit" className={primaryButton}>Ban</button>
          </form>
        </Card>
        <Card title="How a ban works">
          <p className="text-[12.5px] leading-relaxed text-foreground-700">The email and phone number can't book or send quote requests on the site. They see a polite message asking them to call the studio. You can ban someone here or straight from one of their bookings.</p>
        </Card>
      </div>
    </div>
  );
}
