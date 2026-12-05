import { useEffect, useMemo, useState } from "react";
import {
  formatHour,
  formatRange,
  isClosed,
  isDayFull,
  isStartTaken,
  loadTakenSlots,
  startTimes,
  toISODate,
} from "@/lib/booking";
import { FieldLabel } from "@/components/packages/ui";
import Icon from "@/components/base/Icon";

import { DOW, MON, shortDay } from "@/components/packages/helpers";
const DAYS_SHOWN = 21;
/** How far ahead customers can book from a package form (pages of 3 weeks). */
const MAX_PAGE = 8;

/** Three weeks of open days, starting `page` pages after today. */
function upcomingDays(page: number): string[] {
  const list: string[] = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  // skip the open days on earlier pages
  let skip = page * DAYS_SHOWN;
  for (let i = 0; list.length < DAYS_SHOWN && i < 400; i += 1) {
    const iso = toISODate(d);
    if (!isClosed(iso)) {
      if (skip > 0) skip -= 1;
      else list.push(iso);
    }
    d.setDate(d.getDate() + 1);
  }
  return list;
}

/** Start times for the day, leaving out hours that have already begun today. */
function futureStarts(iso: string, hours: number): number[] {
  const all = startTimes(iso, hours);
  if (iso !== toISODate(new Date())) return all;
  const now = new Date().getHours();
  return all.filter((h) => h > now);
}

interface SlotPickerProps {
  date: string;
  startHour: number | null;
  hours: number;
  onChange: (date: string, startHour: number | null) => void;
  error?: string;
}

/** Day strip plus start times, using the studio's opening hours and live availability. */
export default function SlotPicker({ date, startHour, hours, onChange, error }: SlotPickerProps) {
  const [page, setPage] = useState(0);
  const days = useMemo(() => upcomingDays(page), [page]);
  const first = new Date(`${days[0]}T12:00:00`);
  const last = new Date(`${days[days.length - 1]}T12:00:00`);
  const rangeLabel =
    first.getMonth() === last.getMonth()
      ? `${MON[first.getMonth()]} ${first.getFullYear()}`
      : `${MON[first.getMonth()]} – ${MON[last.getMonth()]} ${last.getFullYear()}`;
  const arrow =
    "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/[0.12] text-foreground-700 transition-colors hover:bg-background-200 hover:text-foreground-950 disabled:cursor-not-allowed disabled:opacity-30";
  const [, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    loadTakenSlots(days[0], days[days.length - 1])
      .then(() => live && setTick((n) => n + 1))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [days]);

  const times = date ? futureStarts(date, hours) : [];
  const free = times.filter((hour) => !isStartTaken(date, hour, hours));

  // a longer session can push the chosen start out of reach
  useEffect(() => {
    if (date && startHour !== null && !free.includes(startHour)) onChange(date, null);
  }, [date, startHour, hours, free.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center justify-between gap-3">
          <FieldLabel>Pick a day</FieldLabel>
          <div className="flex items-center gap-2">
            <button type="button" className={arrow} disabled={page === 0} onClick={() => setPage((n) => n - 1)} aria-label="Earlier days">
              <Icon name="ri-arrow-left-s-line" className="text-lg" />
            </button>
            <span className="min-w-[92px] text-center font-display text-[12px] uppercase tracking-[0.12em] text-foreground-950">{rangeLabel}</span>
            <button type="button" className={arrow} disabled={page >= MAX_PAGE} onClick={() => setPage((n) => n + 1)} aria-label="Later days">
              <Icon name="ri-arrow-right-s-line" className="text-lg" />
            </button>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {days.map((iso) => {
            const d = new Date(`${iso}T12:00:00`);
            const full = isDayFull(iso) || futureStarts(iso, hours).every((h) => isStartTaken(iso, h, hours));
            const on = date === iso;
            return (
              <button
                key={iso}
                type="button"
                disabled={full}
                aria-pressed={on}
                aria-label={`${shortDay(iso)}${full ? ", fully booked" : ""}`}
                onClick={() => onChange(iso, startHour)}
                className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[12px] border transition-colors duration-150 ${
                  on
                    ? "border-primary-500 bg-primary-500 text-background-50"
                    : full
                      ? "cursor-not-allowed border-white/[0.05] text-foreground-500/40"
                      : "border-white/[0.08] bg-background-100 text-foreground-950 hover:border-primary-500/50"
                }`}
              >
                <span className="text-[10px] uppercase tracking-[0.1em]">{DOW[d.getDay()]}</span>
                <span className="font-display text-[17px] leading-none">{d.getDate()}</span>
                {d.getDate() === 1 || iso === days[0] ? (
                  <span className="text-[9px] uppercase tracking-[0.08em] opacity-70">{MON[d.getMonth()]}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[12px] text-foreground-600">
          Mon–Fri 10:00–22:00, Sat 10:00–20:00. Grey days are booked.
        </p>
      </div>

      <div>
        <FieldLabel>Start time</FieldLabel>
        <div className="mt-2 flex flex-wrap gap-2">
          {!date && <p className="text-[13px] text-foreground-600">Choose a day first.</p>}
          {date && free.length === 0 && (
            <p className="text-[13px] text-foreground-600">
              No {hours}-hour gap left that day. Try another day or fewer songs.
            </p>
          )}
          {date &&
            times.map((hour) => {
              const taken = !free.includes(hour);
              const on = startHour === hour;
              return (
                <button
                  key={hour}
                  type="button"
                  disabled={taken}
                  aria-pressed={on}
                  onClick={() => onChange(date, hour)}
                  className={`min-h-[40px] cursor-pointer rounded-pill border px-4 text-[13px] font-medium transition-colors duration-150 ${
                    on
                      ? "border-primary-500 bg-primary-500 text-background-50"
                      : taken
                        ? "cursor-not-allowed border-white/[0.06] text-foreground-500/40 line-through"
                        : "border-white/[0.14] text-foreground-800 hover:border-primary-500/50"
                  }`}
                >
                  {formatHour(hour)}
                </button>
              );
            })}
        </div>
        {date && startHour !== null && (
          <p className="mt-2 text-[12.5px] text-foreground-700">
            You have the studio {formatRange(startHour, hours)} ({hours} hours).
          </p>
        )}
        {error && <p className="mt-1.5 text-[12.5px] text-accent-500">{error}</p>}
      </div>
    </div>
  );
}
