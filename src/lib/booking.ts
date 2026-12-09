import { sessions } from "@/mocks/sessions";
import { SUPABASE_URL, backendReady, functionUrl, supabaseHeaders } from "@/lib/backend";

/* ------------------------------------------------------------------ *
 * Session types and rates
 * ------------------------------------------------------------------ */

export interface BookingSession {
  id: string;
  name: string;
  rate: number;
  blurb: string;
  note: string;
  icon: string;
}

export const BOOKING_SESSIONS: BookingSession[] = sessions.map((s) => ({
  id: s.id,
  name: s.name,
  rate: s.pricePerHour,
  blurb: s.blurb,
  note: s.accentNote,
  icon: s.icon,
}));

export function findSession(id: string): BookingSession {
  return BOOKING_SESSIONS.find((s) => s.id === id) ?? BOOKING_SESSIONS[0];
}

/* ------------------------------------------------------------------ *
 * Extras
 * ------------------------------------------------------------------ */

export interface BookingExtra {
  id: string;
  name: string;
  price: number;
  unit: string;
  note?: string;
}

export const BOOKING_EXTRAS: BookingExtra[] = [
  { id: "tuning", name: "Same-day vocal tuning", price: 40, unit: "per song" },
  { id: "stems", name: "Extra stems export", price: 20, unit: "per session" },
  {
    id: "musician",
    name: "Session musician",
    price: 0,
    unit: "on request",
    note: "We'll confirm if a player is free.",
  },
];

export function findExtra(id: string): BookingExtra | undefined {
  return BOOKING_EXTRAS.find((e) => e.id === id);
}

/* ------------------------------------------------------------------ *
 * Opening hours, lengths, money
 * ------------------------------------------------------------------ */

export const DEPOSIT_RATE = 0.3;
export const CANCELLATION_HOURS = 48;
export const LENGTHS = [2, 3, 4, 6, 8];
export const MIN_HOURS = 2;

/** 0 = Sunday … 6 = Saturday. null means closed. */
export const OPEN_HOURS: Record<number, { open: number; close: number } | null> = {
  0: { open: 10, close: 22 },
  1: { open: 10, close: 22 },
  2: { open: 10, close: 22 },
  3: { open: 10, close: 22 },
  4: { open: 10, close: 22 },
  5: { open: 10, close: 22 },
  6: { open: 10, close: 20 },
};

export function formatCHF(value: number): string {
  return `CHF ${Math.round(value).toLocaleString("de-CH").replace(/\u2019/g, "'")}`;
}

export function formatHour(hour: number): string {
  return `${String(Math.floor(hour)).padStart(2, "0")}:00`;
}

export function formatRange(startHour: number, hours: number): string {
  return `${formatHour(startHour)} – ${formatHour(startHour + hours)}`;
}

/** YYYY-MM-DD in local time (never shifts a day across a timezone). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parsed at midday so daylight-saving changes can't move the day. */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

export function weekdayOf(iso: string): number {
  return fromISODate(iso).getDay();
}

export function isClosed(iso: string): boolean {
  return OPEN_HOURS[weekdayOf(iso)] === null;
}

export function isPast(iso: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return fromISODate(iso).getTime() < today.getTime();
}

/* ------------------------------------------------------------------ *
 * Availability
 *
 * Taken hours come from the bookings database (public.taken_slots, which
 * returns no customer data). Loaded per month and cached here.
 * ------------------------------------------------------------------ */

const takenByDay = new Map<string, Array<{ start: number; hours: number }>>();
const loadedRanges = new Set<string>();

export async function loadTakenSlots(fromDay: string, toDay: string): Promise<void> {
  if (!backendReady) return;
  const key = `${fromDay}:${toDay}`;
  if (loadedRanges.has(key)) return;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/taken_slots`, {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({ from_day: fromDay, to_day: toDay }),
  });
  if (!res.ok) return;
  const rows = (await res.json()) as Array<{ day: string; start_hour: number; hours: number }>;
  for (let d = fromISODate(fromDay); toISODate(d) <= toDay; d.setDate(d.getDate() + 1)) {
    takenByDay.set(toISODate(d), []);
  }
  rows.forEach((row) => {
    const list = takenByDay.get(row.day) ?? [];
    list.push({ start: row.start_hour, hours: row.hours });
    takenByDay.set(row.day, list);
  });
  loadedRanges.add(key);
}

/** Forget cached availability, e.g. after a clash when sending. */
export function clearTakenSlots(): void {
  takenByDay.clear();
  loadedRanges.clear();
}

export function isSlotTaken(iso: string, hour: number): boolean {
  return (takenByDay.get(iso) ?? []).some((b) => hour >= b.start && hour < b.start + b.hours);
}

/** True when every open hour of the day is booked or held by the team. */
export function isDayFull(iso: string): boolean {
  const hours = startTimes(iso, 1);
  return hours.length > 0 && hours.every((hour) => isSlotTaken(iso, hour));
}

/** Start times that still leave room for the chosen session length. */
export function startTimes(iso: string, hours: number): number[] {
  const day = OPEN_HOURS[weekdayOf(iso)];
  if (!day) return [];

  const times: number[] = [];
  for (let hour = day.open; hour + hours <= day.close; hour += 1) {
    times.push(hour);
  }
  return times;
}

export function isStartTaken(iso: string, hour: number, hours: number): boolean {
  // a slot is busy if any hour in the booked block is taken
  for (let i = 0; i < hours; i += 1) {
    if (isSlotTaken(iso, hour + i)) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ *
 * Pricing
 * ------------------------------------------------------------------ */

export interface PriceBreakdown {
  base: number;
  extras: number;
  total: number;
  deposit: number;
  onSite: number;
}

export function priceBreakdown(
  rate: number,
  hours: number,
  extraIds: string[],
): PriceBreakdown {
  const base = rate * hours;
  const extras = extraIds.reduce((sum, id) => sum + (findExtra(id)?.price ?? 0), 0);
  const total = base + extras;
  const deposit = Math.round(total * DEPOSIT_RATE);
  return { base, extras, total, deposit, onSite: total - deposit };
}

/* ------------------------------------------------------------------ *
 * Draft + stored bookings
 * ------------------------------------------------------------------ */

export interface BookingDraft {
  sessionId: string;
  date: string;
  startHour: number | null;
  hours: number;
  extras: string[];
  name: string;
  email: string;
  phone: string;
  project: string;
  firstTime: "yes" | "no" | "";
  notes: string;
  terms: boolean;
}

export function emptyDraft(sessionId = BOOKING_SESSIONS[0].id): BookingDraft {
  return {
    sessionId,
    date: "",
    startHour: null,
    hours: 2,
    extras: [],
    name: "",
    email: "",
    phone: "+41 ",
    project: "",
    firstTime: "",
    notes: "",
    terms: false,
  };
}

export interface StoredBooking {
  ref: string;
  key: string;
  sessionId: string;
  sessionName: string;
  date: string;
  startHour: number;
  hours: number;
  extras: string[];
  total: number;
  deposit: number;
  /** "confirmed" | "cancelled" | "completed" */
  status: string;
  paymentMethod: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    project: string;
    firstTime: string;
    notes: string;
  };
  createdAt: string;
}

const STORAGE_KEY = "nfh.bookings.v1";

function readAll(): StoredBooking[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredBooking[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(bookings: StoredBooking[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // storage full or blocked — the flow still shows its success screen
  }
}

function makeRef(existing: StoredBooking[]): string {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidate = `NF-${1000 + Math.floor(Math.random() * 9000)}`;
    if (!existing.some((b) => b.ref === candidate)) return candidate;
  }
  return `NF-${Date.now().toString().slice(-4)}`;
}

function makeKey(): string {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

export function listBookings(): StoredBooking[] {
  return readAll().sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function createBooking(
  draft: BookingDraft,
  paymentMethod: string,
): StoredBooking {
  const existing = readAll();
  const session = findSession(draft.sessionId);
  const price = priceBreakdown(session.rate, draft.hours, draft.extras);

  const booking: StoredBooking = {
    ref: makeRef(existing),
    key: makeKey(),
    sessionId: session.id,
    sessionName: session.name,
    date: draft.date,
    startHour: draft.startHour ?? 10,
    hours: draft.hours,
    extras: draft.extras,
    total: price.total,
    deposit: price.deposit,
    status: "confirmed",
    paymentMethod,
    customer: {
      name: draft.name,
      email: draft.email,
      phone: draft.phone,
      project: draft.project,
      firstTime: draft.firstTime,
      notes: draft.notes,
    },
    createdAt: new Date().toISOString(),
  };

  writeAll([...existing, booking]);
  return booking;
}

export function findBookingByRef(ref: string): StoredBooking | undefined {
  return readAll().find((b) => b.ref.toLowerCase() === ref.toLowerCase());
}

export function updateBooking(ref: string, patch: Partial<StoredBooking>): void {
  const all = readAll();
  writeAll(all.map((b) => (b.ref === ref ? { ...b, ...patch } : b)));
}

/** Hours between now and the session start. Negative if already started. */
export function hoursUntil(booking: StoredBooking): number {
  const start = fromISODate(booking.date);
  start.setHours(booking.startHour, 0, 0, 0);
  return (start.getTime() - Date.now()) / 3_600_000;
}

export function canChangeOnline(booking: StoredBooking): boolean {
  return hoursUntil(booking) > CANCELLATION_HOURS && booking.status === "confirmed";
}

/** Example booking used by /admin in demo mode. */
export function seedDemoBooking(): void {
  if (readAll().length > 0) return;
  const openDay = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    while (OPEN_HOURS[d.getDay()] === null) d.setDate(d.getDate() + 1);
    return d;
  };
  const soon = openDay(1);
  const later = openDay(2);
  const demo: StoredBooking[] = [
    {
      ref: "NF-1234",
      key: "demo",
      sessionId: "recording",
      sessionName: "Recording session",
      date: toISODate(soon),
      startHour: 14,
      hours: 3,
      extras: ["tuning"],
      total: 175,
      deposit: 53,
      status: "confirmed",
      paymentMethod: "card",
      customer: {
        name: "Lena Brandt",
        email: "lena@example.com",
        phone: "+41 79 000 11 22",
        project: "Second single",
        firstTime: "yes",
        notes: "Two verses and a hook, tuned reference ready.",
      },
      createdAt: new Date().toISOString(),
    },
    {
      ref: "NF-1235",
      key: "demo",
      sessionId: "dry-hire",
      sessionName: "Dry hire",
      date: toISODate(later),
      startHour: 11,
      hours: 4,
      extras: ["stems"],
      total: 180,
      deposit: 54,
      status: "confirmed",
      paymentMethod: "twint",
      customer: {
        name: "Marco Rossi",
        email: "marco@example.com",
        phone: "+41 78 222 33 44",
        project: "Beats for an EP",
        firstTime: "no",
        notes: "Wants a boom-bap feel, 90 BPM.",
      },
      createdAt: new Date().toISOString(),
    },
    {
      ref: "AD-2001",
      key: "demo",
      sessionId: "recording",
      sessionName: "Recording session",
      date: toISODate(soon),
      startHour: 18,
      hours: 3,
      extras: [],
      total: 0,
      deposit: 0,
      status: "admin hold",
      paymentMethod: "admin",
      customer: {
        name: "Tom Luska",
        email: "tom@nileflowhouse.com",
        phone: "",
        project: "Own session",
        firstTime: "",
        notes: "Reserved by Tom Luska. Finishing the Jenva single.",
      },
      createdAt: new Date().toISOString(),
    },
  ];
  writeAll(demo);
}
/* ------------------------------------------------------------------ *
 * Admin reservations: studio time held by the team, no payment taken
 * ------------------------------------------------------------------ */

export const ADMIN_HOLD_PURPOSES = [
  "Own session",
  "Client session (paid outside the site)",
  "Maintenance or setup",
  "Blocked: private",
];

export interface AdminReservationInput {
  adminName: string;
  adminEmail: string;
  purpose: string;
  sessionId: string;
  date: string;
  startHour: number;
  hours: number;
  guest: string;
  notes: string;
}

export function isAdminHold(booking: StoredBooking): boolean {
  return booking.paymentMethod === "admin";
}

/** True if any hour of the block overlaps a booking that isn't cancelled. */
export function overlapsBooking(date: string, startHour: number, hours: number): StoredBooking | undefined {
  return readAll().find(
    (b) =>
      b.status !== "cancelled" &&
      b.date === date &&
      startHour < b.startHour + b.hours &&
      b.startHour < startHour + hours,
  );
}

export function createAdminReservation(input: AdminReservationInput): StoredBooking {
  const existing = readAll();
  const session = findSession(input.sessionId);
  const booking: StoredBooking = {
    ref: makeRef(existing).replace("NF-", "AD-"),
    key: makeKey(),
    sessionId: session.id,
    sessionName: input.purpose === "Maintenance or setup" || input.purpose === "Blocked: private"
      ? input.purpose
      : session.name,
    date: input.date,
    startHour: input.startHour,
    hours: input.hours,
    extras: [],
    total: 0,
    deposit: 0,
    status: "admin hold",
    paymentMethod: "admin",
    customer: {
      name: input.guest.trim() || input.adminName,
      email: input.adminEmail,
      phone: "",
      project: input.purpose,
      firstTime: "",
      notes: `Reserved by ${input.adminName}. ${input.notes}`.trim(),
    },
    createdAt: new Date().toISOString(),
  };
  writeAll([...existing, booking]);
  return booking;
}

/* ------------------------------------------------------------------ *
 * Sending a booking request to the studio
 * With the Supabase backend configured (src/lib/backend.ts), the
 * create-booking function saves the booking and emails studio and customer (Resend).
 * Without it, requests fall back to the Readdy form endpoint.
 * ------------------------------------------------------------------ */

const BOOKING_SUBMIT_ADDR = "https://readdy.ai/api/form/dbdmdtr0h265e6qa8s4g";

export class BookingClashError extends Error {}

export async function sendBookingRequest(booking: StoredBooking): Promise<string> {
  if (backendReady) {
    const res = await fetch(functionUrl("create-booking"), {
      method: "POST",
      headers: supabaseHeaders(),
      body: JSON.stringify({
        sessionId: booking.sessionId,
        date: booking.date,
        startHour: booking.startHour,
        hours: booking.hours,
        extras: booking.extras,
        ...booking.customer,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ref?: string; error?: string };
    if (res.status === 409) throw new BookingClashError(data.error ?? "That time was just taken.");
    if (!res.ok || !data.ok || !data.ref) throw new Error(data.error ?? "Booking was not saved");
    return data.ref;
  }

  const extras = booking.extras
    .map((id) => findExtra(id)?.name ?? id)
    .join(", ");

  const fields: Record<string, string> = {
    form_type: "BOOKING REQUEST",
    booking_ref: booking.ref,
    session: booking.sessionName,
    date: booking.date,
    time: formatRange(booking.startHour, booking.hours),
    hours: String(booking.hours),
    extras: extras || "None",
    total: formatCHF(booking.total),
    payment: "At the studio, cash or TWINT",
    name: booking.customer.name,
    email: booking.customer.email,
    phone: booking.customer.phone,
    project: booking.customer.project,
    first_time: booking.customer.firstTime,
    notes: booking.customer.notes,
  };

  const body = new URLSearchParams();
  Object.entries(fields).forEach(([key, value]) => {
    if (value && value.trim() !== "") body.append(key, value);
  });

  const response = await fetch(BOOKING_SUBMIT_ADDR, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const text = await response.text();
  let code: string | undefined;
  try {
    code = (JSON.parse(text) as { code?: string }).code;
  } catch {
    code = undefined;
  }
  if (!response.ok || code !== "OK") {
    throw new Error("Booking request was not accepted");
  }
  return booking.ref;
}
