/**
 * Studio admin: real sign-in (Supabase Auth, email + password) and the real
 * bookings table. Row-level security only lets emails listed in
 * public.admins read or change bookings, so a stranger who opens /admin and
 * even signs up gets nothing back.
 */
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/backend";

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // unix seconds
  email: string;
}

export type BookingStatus = "requested" | "confirmed" | "cancelled" | "completed" | "no_show";
export type BookingPayment = "on_site" | "paid_cash" | "paid_twint" | "admin_hold";

export interface AdminBooking {
  id: string;
  ref: string;
  session_id: string;
  session_name: string;
  day: string;
  start_hour: number;
  hours: number;
  extras: string[];
  total_chf: number;
  status: BookingStatus;
  payment: BookingPayment;
  name: string;
  email: string;
  phone: string;
  project: string | null;
  first_time: string | null;
  notes: string | null;
  created_at: string;
}

const STORE_KEY = "nfh-admin-session";
/** Owners who confirmed an email code can keep this device signed in for 30 days. */
const DEVICE_KEY = "nfh-admin-device";
const DEVICE_DAYS = 30;

function rememberedUntil(): number {
  try {
    return Number(localStorage.getItem(DEVICE_KEY + "-until") || 0);
  } catch {
    return 0;
  }
}

/** Newest session seen, so an old copy held by the page never reuses a spent refresh token. */
let latest: AdminSession | null = null;

function save(session: AdminSession | null) {
  latest = session;
  try {
    if (session) {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(session));
      if (rememberedUntil() > Date.now()) localStorage.setItem(DEVICE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(STORE_KEY);
      localStorage.removeItem(DEVICE_KEY);
      localStorage.removeItem(DEVICE_KEY + "-until");
    }
  } catch {
    /* private mode: stay signed in for this page only */
  }
}

/** Keep this device signed in (after an email code), or forget it. */
export function rememberDevice(session: AdminSession, on: boolean) {
  try {
    if (on) {
      localStorage.setItem(DEVICE_KEY + "-until", String(Date.now() + DEVICE_DAYS * 86_400_000));
      localStorage.setItem(DEVICE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(DEVICE_KEY);
      localStorage.removeItem(DEVICE_KEY + "-until");
    }
  } catch {
    /* nothing to remember */
  }
}

export function loadSession(): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (raw) return (latest = JSON.parse(raw) as AdminSession);
    if (rememberedUntil() > Date.now()) {
      const kept = localStorage.getItem(DEVICE_KEY);
      return kept ? (latest = JSON.parse(kept) as AdminSession) : null;
    }
    return null;
  } catch {
    return null;
  }
}

function toSession(data: {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: { email?: string };
}): AdminSession {
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Math.floor(Date.now() / 1000) + data.expires_in,
    email: data.user?.email ?? "",
  };
}

async function authRequest(grant: "password" | "refresh_token", body: object) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("auth");
  const session = toSession(await res.json());
  save(session);
  return session;
}

export async function signIn(email: string, password: string): Promise<AdminSession> {
  try {
    return await authRequest("password", { email, password });
  } catch {
    throw new Error("That email and password don't match an admin account.");
  }
}

/**
 * Changes the signed-in admin's own password. The current password is checked
 * first by signing in again; returns the fresh session to keep using.
 */
export async function changePassword(email: string, current: string, next: string): Promise<AdminSession> {
  let session: AdminSession;
  try {
    session = await authRequest("password", { email, password: current });
  } catch {
    throw new Error("Your current password isn't right.");
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password: next }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { msg?: string; message?: string; error_description?: string };
    const msg = data.msg || data.message || data.error_description || "";
    if (/same/i.test(msg)) throw new Error("The new password must be different from the current one.");
    if (/weak|short|characters/i.test(msg)) throw new Error("That password is too weak. Use at least 8 characters with letters and numbers.");
    throw new Error("Couldn't change the password. Try again.");
  }
  return session;
}

export async function signOut(session: AdminSession | null) {
  save(null);
  if (!session) return;
  try {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session.accessToken}` },
    });
  } catch {
    /* already signed out locally */
  }
}

/** Returns a session with a token that is valid for at least another minute. */
export async function freshSession(session: AdminSession): Promise<AdminSession> {
  const s = latest && latest.email === session.email && latest.expiresAt >= session.expiresAt ? latest : session;
  if (s.expiresAt - 60 > Date.now() / 1000) return s;
  return authRequest("refresh_token", { refresh_token: s.refreshToken });
}

/* ------------------------------------------------------------------ *
 * Email links and codes: forgot password, invites, owner sign-in code
 * ------------------------------------------------------------------ */

const ADMIN_URL = () => `${window.location.origin}/admin`;

/** Sends a "reset your password" email whose link opens /admin. */
export async function sendPasswordReset(email: string) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(ADMIN_URL())}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (res.status === 429) throw new Error("Too many emails. Wait a minute and try again.");
  if (!res.ok) throw new Error("Couldn't send the email. Try again.");
}

/** Emails a 6-digit sign-in code (owners confirm new devices with it). */
export async function sendSignInCode(email: string) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/otp?redirect_to=${encodeURIComponent(ADMIN_URL())}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, create_user: false }),
  });
  if (res.status === 429) throw new Error("A code was sent a moment ago. Wait a minute before asking for another.");
  if (!res.ok) throw new Error("Couldn't send the code. Try again.");
}

export async function verifySignInCode(email: string, code: string): Promise<AdminSession> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "email", email, token: code }),
  });
  if (!res.ok) throw new Error("That code isn't right or has expired. Check the newest email.");
  const session = toSession(await res.json());
  save(session);
  return session;
}

/**
 * Reads a sign-in from an email link (#access_token=…&type=recovery|invite|magiclink)
 * and clears it from the address bar. Returns null when the page wasn't opened from one.
 */
export async function sessionFromLink(): Promise<{ session: AdminSession; type: string } | { error: string } | null> {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const clear = () => window.history.replaceState(null, "", window.location.pathname + window.location.search);
  if (hash.get("error")) {
    clear();
    return { error: hash.get("error_code") === "otp_expired" ? "That email link has expired. Ask for a new one." : "That email link didn't work. Ask for a new one." };
  }
  const token = hash.get("access_token");
  if (!token) return null;
  clear();
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) return { error: "That email link has expired. Ask for a new one." };
  const user = (await res.json()) as { email?: string };
  const session = toSession({
    access_token: token,
    refresh_token: hash.get("refresh_token") ?? "",
    expires_in: Number(hash.get("expires_in") ?? 3600),
    user,
  });
  save(session);
  return { session, type: hash.get("type") ?? "magiclink" };
}

/** Sets a new password for the signed-in account (after a reset or invite link). */
export async function setPassword(session: AdminSession, password: string) {
  const s = await freshSession(session);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${s.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error("Couldn't save that password. Pick a stronger one and try again.");
}

/** True when this account is an owner who still has to confirm the sign-in with an email code. */
export async function needsSignInCode(session: AdminSession): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_needs_code`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
      body: "{}",
    });
    return res.ok ? (await res.json()) === true : false;
  } catch {
    return false;
  }
}

async function rest(session: AdminSession, path: string, init: RequestInit = {}) {
  const s = await freshSession(session);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${s.accessToken}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.status === 204 ? null : res.json();
}

/** True only when the signed-in email is listed in public.admins. */
export async function isAdmin(session: AdminSession): Promise<boolean> {
  const rows = (await rest(session, "admins?select=email&limit=1")) as unknown[];
  return rows.length > 0;
}

/** The signed-in admin's display name from public.admins.name, or null when none is set. */
export async function adminName(session: AdminSession): Promise<string | null> {
  const rows = (await rest(
    session,
    `admins?select=name&email=ilike.${encodeURIComponent(session.email)}&limit=1`,
  )) as { name: string | null }[];
  return rows[0]?.name?.trim() || null;
}

export async function fetchBookings(session: AdminSession): Promise<AdminBooking[]> {
  return (await rest(
    session,
    "bookings?select=id,ref,session_id,session_name,day,start_hour,hours,extras,total_chf,status,payment,name,email,phone,project,first_time,notes,created_at&order=day.desc,start_hour.desc&limit=1000",
  )) as AdminBooking[];
}

export async function updateBooking(
  session: AdminSession,
  id: string,
  patch: Partial<Pick<AdminBooking, "status" | "payment" | "notes" | "day" | "start_hour" | "hours">>,
): Promise<AdminBooking> {
  const rows = (await rest(session, `bookings?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(patch),
  })) as AdminBooking[];
  if (!rows[0]) throw new Error("Not allowed");
  return rows[0];
}

/* ------------------------------------------------------------------ *
 * Dashboard data: new bookings, holds, quotes, bans, team
 * ------------------------------------------------------------------ */

export type NewBooking = Pick<
  AdminBooking,
  "session_id" | "session_name" | "day" | "start_hour" | "hours" | "extras" | "total_chf" | "status" | "payment" | "name" | "email" | "phone"
> & Partial<Pick<AdminBooking, "project" | "notes" | "first_time">>;

/** Adds a booking or studio hold. Overlaps are refused by the database (status 409). */
export async function createAdminBooking(session: AdminSession, input: NewBooking): Promise<AdminBooking> {
  const prefix = input.payment === "admin_hold" ? "HOLD" : "NF";
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const ref = `${prefix}-${1000 + Math.floor(Math.random() * 9000)}`;
    try {
      const rows = (await rest(session, "bookings", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ ...input, ref }),
      })) as AdminBooking[];
      return rows[0];
    } catch (e) {
      lastError = e;
      if (!(e instanceof Error) || !e.message.includes("(409)")) break;
      // 409 is either a duplicate ref (retry) or an overlap (stop and report)
      if (await overlaps(session, input.day, input.start_hour, input.hours)) {
        throw new Error("That time overlaps another booking or hold.");
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Couldn't save that booking.");
}

async function overlaps(session: AdminSession, day: string, start: number, hours: number) {
  const rows = (await rest(
    session,
    `bookings?select=start_hour,hours&day=eq.${day}&status=in.(requested,confirmed)`,
  )) as { start_hour: number; hours: number }[];
  return rows.some((r) => start < r.start_hour + r.hours && r.start_hour < start + hours);
}

export async function deleteBooking(session: AdminSession, id: string) {
  const rows = (await rest(session, `bookings?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Prefer: "return=representation" },
  })) as AdminBooking[];
  // row-level security skips rows this admin may not touch (another admin's hold) without an error
  if (!rows.length) throw new Error("Not allowed");
}

export type QuoteStatus = "new" | "replied" | "won" | "archived";
export interface AdminQuote {
  id: string;
  ref: string;
  service: string | null;
  name: string;
  email: string;
  phone: string | null;
  amount: string | null;
  deadline: string | null;
  files_link: string | null;
  references_: string | null;
  budget: string | null;
  message: string | null;
  status: QuoteStatus;
  created_at: string;
}

export async function fetchQuotes(session: AdminSession): Promise<AdminQuote[]> {
  return (await rest(session, "quotes?select=*&order=created_at.desc&limit=500")) as AdminQuote[];
}

export async function updateQuote(session: AdminSession, id: string, status: QuoteStatus): Promise<AdminQuote> {
  const rows = (await rest(session, `quotes?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ status }),
  })) as AdminQuote[];
  return rows[0];
}

export interface BlockedContact {
  id: string;
  email: string | null;
  phone: string | null;
  reason: string | null;
  blocked_by: string | null;
  created_at: string;
}

export async function fetchBlocked(session: AdminSession): Promise<BlockedContact[]> {
  return (await rest(session, "blocked_contacts?select=*&order=created_at.desc")) as BlockedContact[];
}

export async function blockContact(
  session: AdminSession,
  input: { email: string | null; phone: string | null; reason: string | null; blocked_by: string },
): Promise<BlockedContact> {
  const rows = (await rest(session, "blocked_contacts", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(input),
  })) as BlockedContact[];
  return rows[0];
}

export async function unblockContact(session: AdminSession, id: string) {
  await rest(session, `blocked_contacts?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
}

export interface AdminMember {
  email: string;
  name: string | null;
  created_at: string;
  /** The fields below exist once the team SQL (20261205120000) has run. */
  role?: "owner" | "admin";
  color?: string | null;
  phone?: string | null;
  notify_bookings?: boolean;
  notify_quotes?: boolean;
  notify_team?: boolean;
}

export async function fetchAdmins(session: AdminSession): Promise<AdminMember[]> {
  try {
    return (await rest(
      session,
      "admins?select=email,name,created_at,role,color,phone,notify_bookings,notify_quotes,notify_team&order=created_at",
    )) as AdminMember[];
  } catch {
    // older database without profiles yet
    return (await rest(session, "admins?select=email,name,created_at&order=created_at")) as AdminMember[];
  }
}

export type ProfilePatch = Partial<Pick<AdminMember, "name" | "color" | "phone" | "notify_bookings" | "notify_quotes" | "notify_team">>;

/** Saves the signed-in admin's own name, colour, phone or email settings. */
export async function updateMyProfile(session: AdminSession, patch: ProfilePatch): Promise<AdminMember> {
  const rows = (await rest(session, `admins?email=ilike.${encodeURIComponent(session.email)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(patch),
  })) as AdminMember[];
  if (!rows[0]) throw new Error("Not allowed");
  return rows[0];
}

export interface ActivityEntry {
  id: number;
  at: string;
  actor: string;
  email: string | null;
  action: string;
  summary: string;
  ref: string | null;
}

export async function fetchActivity(session: AdminSession, limit = 60): Promise<ActivityEntry[]> {
  return (await rest(session, `activity_log?select=*&order=at.desc&limit=${limit}`)) as ActivityEntry[];
}

/** Owners only: adds a person to the team and emails them a link to set their password. */
export async function inviteAdmin(session: AdminSession, input: { email: string; name: string; role: "owner" | "admin" }) {
  const s = await freshSession(session);
  const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-invite`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${s.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; emailed?: boolean; error?: string };
  if (res.status === 404) throw new Error("Invites aren't switched on yet (the admin-invite function isn't deployed).");
  if (!res.ok || !data.ok) throw new Error(data.error || "Couldn't send the invite. Try again.");
  return { emailed: data.emailed !== false };
}

/**
 * Emails the rest of the team about a hold or booking an admin just added or removed.
 * Best effort: a failed email never blocks the save.
 */
export async function notifyTeam(session: AdminSession, input: { event: "added"; id: string } | { event: "removed"; booking: AdminBooking }) {
  try {
    const s = await freshSession(session);
    await fetch(`${SUPABASE_URL}/functions/v1/team-notify`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${s.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    /* the booking is saved; the email is a courtesy */
  }
}
