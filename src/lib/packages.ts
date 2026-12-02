import { backendReady, functionUrl, supabaseHeaders } from "@/lib/backend";
import { BookingClashError, clearTakenSlots } from "@/lib/booking";

/**
 * The fixed-price packages each open their own form (/package/<id>).
 * Two of them book a real studio slot through create-booking; the other two
 * send a request through create-quote. Keep the booking ones in sync with
 * PACKAGES in supabase/functions/create-booking/index.ts.
 */
export type PackageId = "full-song" | "recording-mix" | "mix-master" | "custom";

export const PACKAGE_IDS: PackageId[] = ["full-song", "recording-mix", "mix-master", "custom"];

/** Studio time booked per song for the packages that book a slot. */
export const HOURS_PER_SONG = 2;
/** Most songs one online package booking can hold (4 songs = 8 hours). */
export const MAX_BOOKED_SONGS = 4;

/** Session ids create-booking knows for the slot-booking packages. */
export const PACKAGE_SESSION_IDS: Record<"recording-mix" | "mix-master", string> = {
  "recording-mix": "pkg-recording-mix",
  "mix-master": "pkg-mix-master",
};

export function isPackageId(value: string | undefined | null): value is PackageId {
  return Boolean(value && (PACKAGE_IDS as string[]).includes(value));
}

export function packageLink(id: PackageId): string {
  return `/package/${id}`;
}

export function songsLabel(n: number): string {
  return n === 1 ? "1 song" : `${n} songs`;
}

/** Turns labelled answers into readable lines for the studio email and admin. */
export function answerLines(pairs: Array<[string, string | undefined | null]>): string {
  return pairs
    .filter(([, value]) => value && value.trim() !== "")
    .map(([label, value]) => `${label}: ${value!.trim()}`)
    .join("\n");
}

export interface PackageBookingInput {
  sessionId: string;
  songs: number;
  date: string;
  startHour: number;
  name: string;
  email: string;
  phone: string;
  project: string;
  notes: string;
}

/** Books the slot. Throws BookingClashError if someone took it first. */
export async function sendPackageBooking(input: PackageBookingInput): Promise<string> {
  if (!backendReady) throw new Error("Online booking is not available right now.");
  const res = await fetch(functionUrl("create-booking"), {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({ ...input, hours: input.songs * HOURS_PER_SONG, extras: [] }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; ref?: string; error?: string };
  if (res.status === 409) {
    clearTakenSlots();
    throw new BookingClashError(data.error ?? "That time was just taken. Please pick another.");
  }
  if (!res.ok || !data.ok || !data.ref) throw new Error(data.error ?? "We couldn't save your booking.");
  return data.ref;
}

export interface PackageRequestInput {
  service: string;
  name: string;
  email: string;
  phone?: string;
  scope?: string;
  deadline?: string;
  file_link?: string;
  references?: string;
  budget?: string;
  message: string;
}

/** Sends a request the studio answers by email (saved under Quote requests in /admin). */
export async function sendPackageRequest(input: PackageRequestInput): Promise<string> {
  const body: Record<string, string> = {};
  Object.entries(input).forEach(([key, value]) => {
    if (typeof value === "string" && value.trim() !== "") body[key] = value.trim();
  });
  const res = await fetch(functionUrl("create-quote"), {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; ref?: string; error?: string } | null;
  if (!res.ok || !data?.ok) throw new Error(data?.error ?? "We couldn't send that just now.");
  return data.ref ?? "";
}
