import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Icon from "@/components/base/Icon";
import PhoneField from "@/components/form/PhoneField";
import { BOOKING_EXTRAS, BOOKING_SESSIONS, OPEN_HOURS } from "@/lib/booking";
import type { AdminBooking, NewBooking } from "@/lib/adminApi";
import { Card, chf, hh, inputClass, isLive, labelClass, prettyDay, primaryButton, todayZurich, weekday } from "@/pages/admin/components/ui";

const PURPOSES = ["Own session", "Client session (paid outside the site)", "Maintenance or setup", "Blocked: private"];
const LENGTHS = [1, 2, 3, 4, 5, 6, 8, 10, 12];
const HOURS = Array.from({ length: 15 }, (_, i) => 8 + i);

export interface ReservePrefill {
  day: string;
  hour: number;
  hours?: number;
}

export default function ReservePanel({ me, bookings, prefill, onCreate }: {
  me: { name: string; email: string; phone?: string };
  bookings: AdminBooking[];
  prefill: ReservePrefill | null;
  onCreate: (input: NewBooking) => Promise<AdminBooking>;
}) {
  const [mode, setMode] = useState<"hold" | "customer">("hold");
  const [day, setDay] = useState(prefill?.day ?? todayZurich());
  const [start, setStart] = useState(prefill?.hour ?? 14);
  const [hours, setHours] = useState(prefill?.hours ?? 2);
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [sessionId, setSessionId] = useState(BOOKING_SESSIONS[0].id);
  const [extras, setExtras] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<AdminBooking | null>(null);
  // a new time means a new booking: drop the "Saved" note so a real overlap shows again
  useEffect(() => setDone(null), [day, start, hours]);

  const session = BOOKING_SESSIONS.find((s) => s.id === sessionId) ?? BOOKING_SESSIONS[0];
  const total = session.rate * hours + extras.reduce((sum, id) => sum + (BOOKING_EXTRAS.find((e) => e.id === id)?.price ?? 0), 0);
  const open = OPEN_HOURS[weekday(day)];
  const outside = !open || start < open.open || start + hours > open.close;
  const clash = useMemo(
    () => bookings.filter(isLive).find((b) => b.day === day && start < b.start_hour + b.hours && b.start_hour < start + hours),
    [bookings, day, start, hours],
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (mode === "customer" && (!name.trim() || !email.trim())) {
      setError("Add the customer's name and email.");
      return;
    }
    setBusy(true);
    try {
      const base = { day, start_hour: start, hours };
      const input: NewBooking =
        mode === "hold"
          ? { ...base, session_id: "hold", session_name: "Studio hold", extras: [], total_chf: 0, status: "confirmed",
              payment: "admin_hold", name: me.name, email: me.email, phone: me.phone ?? "", project: purpose, notes: notes.trim() || null }
          : { ...base, session_id: session.id, session_name: session.name, extras: extras.map((id) => BOOKING_EXTRAS.find((e) => e.id === id)?.name ?? id),
              total_chf: total, status: "confirmed", payment: "on_site", name: name.trim(), email: email.trim(),
              phone: phone.trim(), notes: [notes.trim(), `Added by ${me.name}`].filter(Boolean).join("\n") };
      const row = await onCreate(input);
      setDone(row);
      setName(""); setEmail(""); setPhone(""); setNotes(""); setExtras([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const tab = (id: typeof mode, label: string, icon: string) => (
    <button type="button" onClick={() => { setMode(id); setDone(null); }}
      className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-pill px-4 py-2.5 text-[11.5px] uppercase tracking-[0.1em] transition-colors ${
        mode === id ? "bg-primary-500 text-background-50" : "text-foreground-700 hover:text-foreground-950"}`}>
      <Icon name={icon} className="text-sm" />{label}
    </button>
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
      <Card>
        <div className="flex gap-1 rounded-pill border border-white/[0.1] p-1">
          {tab("hold", "Hold the room", "ri-lock-line")}
          {tab("customer", "Customer booking", "ri-user-add-line")}
        </div>
        <p className="mt-3 text-[12.5px] leading-relaxed text-foreground-600">
          {mode === "hold"
            ? "Blocks the time for your own work. It's free, and customers can't book those hours on the site."
            : "For a booking that came in by phone, WhatsApp or in person. It blocks the time on the site and shows in your lists."}
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block"><span className={labelClass}>Day</span>
              <input type="date" value={day} min={todayZurich()} onChange={(e) => setDay(e.target.value)} className={inputClass} required />
            </label>
            <label className="block"><span className={labelClass}>Start</span>
              <select value={start} onChange={(e) => setStart(Number(e.target.value))} className={`${inputClass} nfh-select`}>
                {HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}
              </select>
            </label>
            <label className="block"><span className={labelClass}>Length</span>
              <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className={`${inputClass} nfh-select`}>
                {LENGTHS.map((h) => <option key={h} value={h}>{h} {h === 1 ? "hour" : "hours"}</option>)}
              </select>
            </label>
          </div>

          {mode === "hold" ? (
            <label className="block"><span className={labelClass}>What for</span>
              <select value={purpose} onChange={(e) => setPurpose(e.target.value)} className={`${inputClass} nfh-select`}>
                {PURPOSES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block"><span className={labelClass}>Session</span>
                  <select value={sessionId} onChange={(e) => setSessionId(e.target.value)} className={`${inputClass} nfh-select`}>
                    {BOOKING_SESSIONS.map((s) => <option key={s.id} value={s.id}>{s.name} · CHF {s.rate}/h</option>)}
                  </select>
                </label>
                <div>
                  <span className={labelClass}>Extras</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {BOOKING_EXTRAS.map((x) => {
                      const on = extras.includes(x.id);
                      return (
                        <button key={x.id} type="button" onClick={() => setExtras((v) => (on ? v.filter((i) => i !== x.id) : [...v, x.id]))}
                          className={`cursor-pointer rounded-pill border px-3 py-1.5 text-[11.5px] ${on ? "border-primary-500 bg-primary-500/[0.12] text-primary-500" : "border-white/[0.12] text-foreground-700"}`}>
                          {x.name}{x.price ? ` +${x.price}` : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block"><span className={labelClass}>Customer name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Their full name" />
                </label>
                <label className="block"><span className={labelClass}>Email</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="name@example.com" />
                </label>
              </div>
              <div>
                <span className={labelClass}>Phone</span>
                <div className="mt-1.5"><PhoneField key={done?.id ?? "new"} id="adm-phone" value={phone} onChange={setPhone} inputClass={inputClass.replace("mt-1.5 ", "")} /></div>
              </div>
            </>
          )}

          <label className="block"><span className={labelClass}>Note (only the team sees it)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputClass} placeholder="Optional" />
          </label>

          {done && (
            <div className="rounded-[10px] border border-primary-500/40 bg-primary-500/[0.08] px-3 py-2.5 text-[12.5px]">
              <p className="flex items-center gap-2 text-primary-500">
                <Icon name="ri-checkbox-circle-line" className="text-sm" />
                Saved {done.ref}: {prettyDay(done.day, false)}, {hh(done.start_hour)}–{hh(done.start_hour + done.hours)}
              </p>
              <p className="mt-1 text-foreground-600">It's in Bookings now. Pick another time to add one more.</p>
            </div>
          )}
          {clash && clash.id !== done?.id && (
            <p className="flex items-start gap-2 rounded-[10px] bg-rose-400/[0.08] px-3 py-2.5 text-[12.5px] text-rose-300">
              <Icon name="ri-error-warning-line" className="mt-0.5 text-sm" />
              Overlaps {clash.name} ({hh(clash.start_hour)}–{hh(clash.start_hour + clash.hours)}). Pick another time.
            </p>
          )}
          {!clash && outside && (
            <p className="flex items-start gap-2 rounded-[10px] bg-amber-400/[0.08] px-3 py-2.5 text-[12.5px] text-amber-200">
              <Icon name="ri-information-line" className="mt-0.5 text-sm" />
              That's outside opening hours. It still saves, it just won't show on the public calendar.
            </p>
          )}
          {error && <p className="text-[13px] text-rose-400">{error}</p>}

          <button type="submit" disabled={busy || Boolean(clash)} className={primaryButton}
            title={clash && clash.id === done?.id ? "Already saved. Pick another time to add one more." : undefined}>
            <Icon name={mode === "hold" ? "ri-lock-line" : "ri-check-line"} className="text-sm" />
            {busy ? "Saving…" : mode === "hold" ? "Hold this time" : `Add booking · ${chf(total)}`}
          </button>
        </form>
      </Card>

      <div className="space-y-4">
        {done && (
          <Card className="border-primary-500/40">
            <p className="flex items-center gap-2 text-[13px] text-primary-500"><Icon name="ri-checkbox-circle-line" />Saved {done.ref}</p>
            <p className="mt-2 text-[13px] text-foreground-800">{prettyDay(done.day)} · {hh(done.start_hour)}–{hh(done.start_hour + done.hours)}</p>
            <p className="mt-1 text-[12px] text-foreground-600">It's blocked on the site now. No email was sent.</p>
          </Card>
        )}
        <Card title="Summary">
          <dl className="space-y-2 text-[13px]">
            <div className="flex justify-between gap-3"><dt className="text-foreground-600">When</dt><dd className="text-right text-foreground-950">{prettyDay(day, false)}, {hh(start)}–{hh(start + hours)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-foreground-600">Type</dt><dd className="text-right text-foreground-950">{mode === "hold" ? purpose : session.name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-foreground-600">Price</dt><dd className="text-right font-display text-foreground-950">{mode === "hold" ? "Free" : chf(total)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-foreground-600">By</dt><dd className="text-right text-foreground-950">{me.name}</dd></div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
