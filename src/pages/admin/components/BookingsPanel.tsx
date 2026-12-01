import { useMemo, useState } from "react";
import Icon from "@/components/base/Icon";
import type { AdminBooking } from "@/lib/adminApi";
import BookingCard from "@/pages/admin/components/BookingCard";
import type { BookingPatch } from "@/pages/admin/components/BookingCard";
import { Empty, inputClass, isHold, todayZurich } from "@/pages/admin/components/ui";

const FILTERS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "requested", label: "To confirm" },
  { id: "holds", label: "Studio holds" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
] as const;
export type BookingFilter = (typeof FILTERS)[number]["id"];

export default function BookingsPanel({ bookings, filter, setFilter, focus, onUpdate, onDelete }: {
  bookings: AdminBooking[];
  filter: BookingFilter;
  setFilter: (f: BookingFilter) => void;
  focus: string | null;
  onUpdate: (id: string, patch: BookingPatch) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const today = todayZurich();
  const shown = useMemo(() => {
    const live = (b: AdminBooking) => b.status === "requested" || b.status === "confirmed";
    let list = bookings;
    if (focus) list = list.filter((b) => b.id === focus);
    else {
      switch (filter) {
        case "upcoming": list = list.filter((b) => b.day >= today && live(b)).reverse(); break;
        case "requested": list = list.filter((b) => b.status === "requested").reverse(); break;
        case "holds": list = list.filter((b) => isHold(b) && b.day >= today && live(b)).reverse(); break;
        case "past": list = list.filter((b) => b.day < today && b.status !== "cancelled"); break;
        case "cancelled": list = list.filter((b) => b.status === "cancelled"); break;
      }
    }
    const term = q.trim().toLowerCase();
    if (term) list = list.filter((b) => [b.name, b.email, b.phone, b.ref, b.project ?? "", b.notes ?? ""].some((v) => v.toLowerCase().includes(term)));
    return list;
  }, [bookings, filter, focus, q, today]);
  const toConfirm = bookings.filter((b) => b.status === "requested").length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)}
            className={`cursor-pointer rounded-pill border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.1em] transition-colors ${
              filter === f.id && !focus ? "border-primary-500 bg-primary-500/[0.12] text-primary-500" : "border-white/[0.12] text-foreground-700 hover:border-primary-500/50"}`}>
            {f.label}
            {f.id === "requested" && toConfirm > 0 && <span className="ml-1.5 text-amber-200">{toConfirm}</span>}
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-64">
          <Icon name="ri-search-line" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-foreground-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, ref…" className={`${inputClass} mt-0 pl-8`} />
        </div>
      </div>
      {focus && (
        <button type="button" onClick={() => setFilter(filter)} className="mt-4 cursor-pointer text-[12px] text-primary-500">
          <Icon name="ri-arrow-left-line" className="mr-1" />Show all bookings
        </button>
      )}
      <div className="mt-5">
        {shown.length === 0 ? (
          <Empty>{q ? "No bookings match that search." : "Nothing here yet."}</Empty>
        ) : (
          <ul className="space-y-3">
            {shown.map((b) => (
              <BookingCard key={b.id} booking={b} onUpdate={(p) => onUpdate(b.id, p)} onDelete={() => onDelete(b.id)} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
