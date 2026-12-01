import { useMemo, useState } from "react";
import Icon from "@/components/base/Icon";
import { OPEN_HOURS } from "@/lib/booking";
import type { AdminBooking } from "@/lib/adminApi";
import { addDays, hh, isHold, isLive, todayZurich, weekday } from "@/pages/admin/components/ui";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function CalendarPanel({ bookings, onPick, onOpen }: {
  bookings: AdminBooking[];
  onPick: (day: string, hour: number) => void;
  onOpen: (b: AdminBooking) => void;
}) {
  const [offset, setOffset] = useState(0);
  const today = todayZurich();
  const days = useMemo(() => {
    const monday = addDays(today, -((weekday(today) + 6) % 7) + offset * 7);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [today, offset]);
  const live = bookings.filter(isLive);
  const at = (day: string, hour: number) => live.find((b) => b.day === day && hour >= b.start_hour && hour < b.start_hour + b.hours);
  const label = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-[13px] uppercase tracking-[0.14em] text-foreground-950">
          {label(days[0])} – {label(days[6])}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setOffset((v) => v - 1)} aria-label="Previous week"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] text-foreground-700 hover:bg-background-100">
            <Icon name="ri-arrow-left-s-line" className="text-lg" />
          </button>
          <button type="button" onClick={() => setOffset(0)}
            className="cursor-pointer whitespace-nowrap rounded-pill border border-white/[0.12] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-foreground-700 hover:bg-background-100">
            This week
          </button>
          <button type="button" onClick={() => setOffset((v) => v + 1)} aria-label="Next week"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] text-foreground-700 hover:bg-background-100">
            <Icon name="ri-arrow-right-s-line" className="text-lg" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((day, i) => {
          const open = OPEN_HOURS[weekday(day)];
          const slots = open ? Array.from({ length: open.close - open.open }, (_, k) => open.open + k) : [];
          const past = day < today;
          return (
            <div key={day} className={`rounded-card border p-2.5 ${day === today ? "border-primary-500/50 bg-primary-500/[0.05]" : "border-white/[0.08] bg-background-100"} ${past ? "opacity-60" : ""}`}>
              <div className="flex items-baseline justify-between gap-2 px-1 pb-2">
                <span className="text-[10px] uppercase tracking-[0.14em] text-foreground-600">{DAY_NAMES[i]}</span>
                <span className="font-display text-[13px] text-foreground-950">{Number(day.slice(8))}</span>
              </div>
              {!open ? (
                <p className="px-1 py-3 text-[11px] text-foreground-500">Closed</p>
              ) : (
                <div className="flex flex-col gap-1">
                  {slots.map((hour) => {
                    const b = at(day, hour);
                    const start = b && b.start_hour === hour;
                    const tone = !b
                      ? "text-foreground-500 hover:bg-background-200"
                      : isHold(b)
                        ? "bg-amber-400/[0.16] text-amber-300"
                        : b.status === "requested"
                          ? "bg-white/[0.08] text-foreground-800 outline outline-1 outline-dashed outline-primary-500/50"
                          : "bg-primary-500/[0.18] text-primary-500";
                    return (
                      <button key={hour} type="button" disabled={!b && past}
                        onClick={() => (b ? onOpen(b) : onPick(day, hour))}
                        title={b ? `${b.name} · ${isHold(b) ? b.project || "Studio hold" : b.session_name}` : "Free: click to reserve"}
                        className={`flex min-h-[26px] cursor-pointer items-center justify-between gap-1 rounded-[5px] px-1.5 text-[10px] transition-colors disabled:cursor-default ${tone}`}>
                        <span>{hh(hour)}</span>
                        {start && <span className="max-w-[60px] truncate text-[9.5px]">{b.name.split(" ")[0]}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-foreground-600">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary-500/60" />Confirmed</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-dashed border-primary-500/70" />To confirm</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400/60" />Studio hold</span>
        <span>Click a free hour to reserve it, or a booking to open it.</span>
      </div>
    </div>
  );
}
