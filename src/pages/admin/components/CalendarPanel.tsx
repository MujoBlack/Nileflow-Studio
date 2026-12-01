import { useMemo, useState } from "react";
import Icon from "@/components/base/Icon";
import { OPEN_HOURS } from "@/lib/booking";
import type { AdminBooking } from "@/lib/adminApi";
import { addDays, chf, hasEnded, hh, hourZurich, isHold, isLive, todayZurich, weekday } from "@/pages/admin/components/ui";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const monthLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const firstName = (b: AdminBooking) => (isHold(b) ? b.project || "Hold" : b.name.split(" ")[0]);

/** Month overview: each day shows a bar of its open hours, filled where booked. Picking a day opens its hours. */
export default function CalendarPanel({ bookings, onPick, onOpen }: {
  bookings: AdminBooking[];
  onPick: (day: string, hour: number) => void;
  onOpen: (b: AdminBooking) => void;
}) {
  const today = todayZurich();
  const [month, setMonth] = useState(today.slice(0, 7) + "-01");
  const [selected, setSelected] = useState(today);

  const live = useMemo(() => bookings.filter(isLive), [bookings]);
  const byDay = useMemo(() => {
    const map = new Map<string, AdminBooking[]>();
    for (const b of live) map.set(b.day, [...(map.get(b.day) ?? []), b]);
    for (const list of map.values()) list.sort((a, b) => a.start_hour - b.start_hour);
    return map;
  }, [live]);

  // 6 rows of 7 days, starting on the Monday on or before the 1st
  const cells = useMemo(() => {
    const start = addDays(month, -((weekday(month) + 6) % 7));
    const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    // drop a last row that is fully in the next month
    return days.slice(35).every((d) => d.slice(0, 7) !== month.slice(0, 7)) ? days.slice(0, 35) : days;
  }, [month]);

  const shiftMonth = (n: number) => {
    const [y, m] = month.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1 + n, 1, 12)).toISOString().slice(0, 10);
    setMonth(next);
    setSelected(next.slice(0, 7) === today.slice(0, 7) ? today : next);
  };
  const goToday = () => {
    setMonth(today.slice(0, 7) + "-01");
    setSelected(today);
  };

  const at = (day: string, hour: number) => (byDay.get(day) ?? []).find((b) => hour >= b.start_hour && hour < b.start_hour + b.hours);
  const bookedHours = (day: string) => (byDay.get(day) ?? []).reduce((sum, b) => sum + b.hours, 0);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="font-display text-[15px] uppercase tracking-[0.1em] text-foreground-950">{monthLabel(month)}</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] text-foreground-700 hover:bg-background-100">
              <Icon name="ri-arrow-left-s-line" className="text-lg" />
            </button>
            <button type="button" onClick={goToday}
              className="cursor-pointer whitespace-nowrap rounded-pill border border-white/[0.12] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-foreground-700 hover:bg-background-100">
              Today
            </button>
            <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] text-foreground-700 hover:bg-background-100">
              <Icon name="ri-arrow-right-s-line" className="text-lg" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {DAY_NAMES.map((d) => (
            <p key={d} className="pb-1 pl-1 text-[10px] uppercase tracking-[0.12em] text-foreground-600">
              <span className="sm:hidden">{d.charAt(0)}</span><span className="hidden sm:inline">{d}</span>
            </p>
          ))}
          {cells.map((day) => {
            const open = OPEN_HOURS[weekday(day)];
            const inMonth = day.slice(0, 7) === month.slice(0, 7);
            const list = byDay.get(day) ?? [];
            const hours = bookedHours(day);
            const isSel = day === selected;
            const isToday = day === today;
            return (
              <button key={day} type="button" onClick={() => setSelected(day)} aria-pressed={isSel}
                aria-label={`${dayLabel(day)}: ${open ? `${hours} of ${open.close - open.open} hours booked` : "closed"}`}
                className={`flex min-h-[54px] cursor-pointer flex-col gap-1 overflow-hidden rounded-[9px] border p-1.5 text-left transition-colors sm:min-h-[92px] sm:rounded-[11px] sm:p-2 ${
                  isSel ? "border-primary-500 bg-primary-500/[0.08]" : "border-white/[0.06] bg-background-100 hover:border-white/[0.16]"
                } ${inMonth ? "" : "opacity-35"} ${day < today && !isSel ? "opacity-60" : ""}`}>
                <span className="flex items-baseline justify-between gap-1">
                  <span className={`text-[11px] font-semibold sm:text-[12px] ${isToday ? "text-primary-500" : "text-foreground-950"}`}>{Number(day.slice(8))}</span>
                  {hours > 0 && <span className="hidden text-[10px] text-foreground-500 sm:inline">{hours} h</span>}
                </span>
                {open ? (
                  <span className="flex gap-px" aria-hidden="true">
                    {Array.from({ length: open.close - open.open }, (_, k) => {
                      const b = at(day, open.open + k);
                      const tone = !b ? "bg-white/[0.08]" : isHold(b) ? "bg-amber-400" : "bg-primary-500";
                      return <span key={k} className={`h-1 flex-1 rounded-[1px] sm:h-[5px] ${tone}`} />;
                    })}
                  </span>
                ) : (
                  <span className="hidden text-[10px] text-foreground-500 sm:block">Closed</span>
                )}
                <span className="hidden flex-col gap-0.5 sm:flex">
                  {list.slice(0, 2).map((b) => (
                    <span key={b.id} className={`truncate text-[10.5px] ${isHold(b) ? "text-amber-200" : "text-primary-200"}`}>
                      {String(b.start_hour).padStart(2, "0")} {firstName(b)}
                    </span>
                  ))}
                  {list.length > 2 && <span className="text-[10px] text-foreground-500">+{list.length - 2} more</span>}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-foreground-600">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary-500" />Booked</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />Studio hold</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-white/[0.12]" />Free</span>
        </div>
      </div>

      <DayPanel day={selected} list={byDay.get(selected) ?? []} at={at} today={today} onPick={onPick} onOpen={onOpen} />
    </div>
  );
}

function DayPanel({ day, list, at, today, onPick, onOpen }: {
  day: string;
  list: AdminBooking[];
  at: (day: string, hour: number) => AdminBooking | undefined;
  today: string;
  onPick: (day: string, hour: number) => void;
  onOpen: (b: AdminBooking) => void;
}) {
  const open = OPEN_HOURS[weekday(day)];
  const booked = list.reduce((sum, b) => sum + b.hours, 0);
  const expected = list.filter((b) => !isHold(b)).reduce((sum, b) => sum + Number(b.total_chf || 0), 0);
  const nowHour = day === today ? hourZurich() : -1;
  const pastHour = (h: number) => day < today || (day === today && h < nowHour);

  const rows: { hour: number; booking?: AdminBooking }[] = [];
  if (open) {
    for (let h = open.open; h < open.close; h++) {
      const b = at(day, h);
      if (b && b.start_hour !== h && h !== open.open) continue;
      rows.push({ hour: h, booking: b });
    }
  }

  return (
    <aside className="rounded-card border border-white/[0.08] bg-background-100 p-4 xl:sticky xl:top-6 xl:self-start">
      <p className="text-[10.5px] uppercase tracking-[0.16em] text-primary-500">{day === today ? "Today" : dayLabel(day)}</p>
      <p className="mt-1.5 font-display text-[20px] uppercase leading-none text-foreground-950">
        {open ? `${booked} of ${open.close - open.open} h booked` : "Closed"}
      </p>
      {open && <p className="mt-1.5 text-[11.5px] text-foreground-600">{day === today ? dayLabel(day) + " · " : ""}{expected > 0 ? `${chf(expected)} expected` : "Nothing to charge yet"}</p>}

      {open ? (
        <div className="mt-4 flex flex-col gap-1">
          {rows.map(({ hour, booking: b }) => {
            if (b) {
              const hold = isHold(b);
              return (
                <button key={hour} type="button" onClick={() => onOpen(b)}
                  className={`flex cursor-pointer items-stretch gap-3 rounded-[9px] p-2 text-left transition-colors ${
                    hold ? "bg-amber-400/[0.12] hover:bg-amber-400/[0.18]" : "bg-primary-500/[0.12] hover:bg-primary-500/[0.18]"} ${hasEnded(b) ? "opacity-60" : ""}`}
                  style={{ minHeight: `${b.hours * 30 + (b.hours - 1) * 4}px` }}>
                  <span className={`w-1 shrink-0 rounded-full ${hold ? "bg-amber-400" : "bg-primary-500"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-foreground-950">{hold ? b.project || "Studio hold" : b.name}</span>
                    <span className="block truncate text-[11.5px] text-foreground-600">
                      {hh(b.start_hour)}–{hh(b.start_hour + b.hours)} · {hold ? `Hold by ${b.name}` : `${b.session_name} · ${chf(Number(b.total_chf || 0))}`}
                    </span>
                  </span>
                  <Icon name="ri-arrow-right-s-line" className="self-center text-base text-foreground-500" />
                </button>
              );
            }
            const past = pastHour(hour);
            return (
              <button key={hour} type="button" disabled={past} onClick={() => onPick(day, hour)}
                className="group flex min-h-[30px] cursor-pointer items-center gap-3 rounded-[8px] border border-dashed border-white/[0.07] px-2 text-left text-[11.5px] text-foreground-500 transition-colors hover:border-primary-500/50 hover:bg-primary-500/[0.05] disabled:cursor-default disabled:opacity-40 disabled:hover:border-white/[0.07] disabled:hover:bg-transparent">
                <span className="w-10 shrink-0">{hh(hour)}</span>
                {!past && <span className="ml-auto text-primary-500 opacity-70 group-hover:opacity-100">+ Add</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 text-[12.5px] text-foreground-600">The studio is closed on this day.</p>
      )}
    </aside>
  );
}
