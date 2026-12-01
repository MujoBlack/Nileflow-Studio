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

export type BookingStatus = "requested" | "confirmed" | "cancelled" | "completed";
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

function save(session: AdminSession | null) {
  try {
    if (session) sessionStorage.setItem(STORE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* private mode: stay signed in for this page only */
  }
}

export function loadSession(): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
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
  if (session.expiresAt - 60 > Date.now() / 1000) return session;
  return authRequest("refresh_token", { refresh_token: session.refreshToken });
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
  patch: Partial<Pick<AdminBooking, "status" | "payment">>,
): Promise<AdminBooking> {
  const rows = (await rest(session, `bookings?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(patch),
  })) as AdminBooking[];
  return rows[0];
}
