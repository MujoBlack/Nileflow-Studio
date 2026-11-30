// Nile Flow House: create a booking request and email the studio + customer.
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   GMAIL_USER          Gmail address that sends the emails (bookingsslfiq@gmail.com)
//   GMAIL_APP_PASSWORD  16-character Google app password for that account
//   NOTIFY_EMAIL        where every booking is sent (comma-separated for several);
//                       defaults to GMAIL_USER
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import nodemailer from "npm:nodemailer@6.9.16";

// Keep in sync with src/mocks/sessions.ts and src/lib/booking.ts
const SESSIONS: Record<string, { name: string; rate: number }> = {
  recording: { name: "Recording session", rate: 45 },
  podcast: { name: "Podcast & voiceover", rate: 60 },
  "dry-hire": { name: "Dry hire", rate: 40 },
};
const EXTRAS: Record<string, { name: string; price: number }> = {
  tuning: { name: "Same-day vocal tuning", price: 40 },
  stems: { name: "Extra stems export", price: 20 },
  musician: { name: "Session musician (on request)", price: 0 },
};
// 0 = Sunday … 6 = Saturday
const OPEN_HOURS: Record<number, { open: number; close: number } | null> = {
  0: null,
  1: { open: 10, close: 22 },
  2: { open: 10, close: 22 },
  3: { open: 10, close: 22 },
  4: { open: 10, close: 22 },
  5: { open: 10, close: 22 },
  6: { open: 10, close: 20 },
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

function prettyDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function todayInZurich() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date());
}

async function sendEmail(to: string[], subject: string, html: string, replyTo?: string) {
  const user = Deno.env.get("GMAIL_USER");
  const pass = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!user || !pass || to.length === 0) return { ok: false, error: "email not configured" };
  try {
    // Supabase blocks ports 25 and 587, so use Gmail's SSL port 465
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass: pass.replace(/\s/g, "") },
    });
    await transport.sendMail({
      from: `Nile Flow House <${user}>`,
      to: to.join(", "),
      subject,
      html,
      replyTo,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  // honeypot
  if (str(input.website)) return json({ ok: true, ref: "NF-0000" });

  const sessionId = str(input.sessionId, 40);
  const session = SESSIONS[sessionId];
  const day = str(input.date, 10);
  const startHour = Number(input.startHour);
  const hours = Number(input.hours);
  const extras = Array.isArray(input.extras)
    ? [...new Set(input.extras.filter((e): e is string => typeof e === "string" && e in EXTRAS))]
    : [];
  const name = str(input.name, 120);
  const email = str(input.email, 200);
  const phone = str(input.phone, 40);
  const project = str(input.project, 200);
  const firstTime = str(input.firstTime, 10);
  const notes = str(input.notes, 2000);

  if (!session) return json({ error: "Unknown session type" }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ error: "Invalid date" }, 400);
  if (!Number.isInteger(startHour) || !Number.isInteger(hours) || hours < 1 || hours > 12)
    return json({ error: "Invalid time" }, 400);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || phone.replace(/\D/g, "").length < 9)
    return json({ error: "Please check your name, email and phone" }, 400);
  if (day < todayInZurich()) return json({ error: "That day has passed" }, 400);

  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  const open = OPEN_HOURS[weekday];
  if (!open || startHour < open.open || startHour + hours > open.close)
    return json({ error: "The studio is closed at that time" }, 400);

  const total = session.rate * hours + extras.reduce((sum, id) => sum + EXTRAS[id].price, 0);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  let ref = "";
  let inserted: { ref: string; manage_key: string } | null = null;
  for (let attempt = 0; attempt < 5 && !inserted; attempt += 1) {
    ref = `NF-${1000 + Math.floor(Math.random() * 9000)}`;
    const { data, error } = await supabase
      .from("bookings")
      .insert({
        ref,
        session_id: sessionId,
        session_name: session.name,
        day,
        start_hour: startHour,
        hours,
        extras,
        total_chf: total,
        name,
        email,
        phone,
        project: project || null,
        first_time: firstTime || null,
        notes: notes || null,
      })
      .select("ref, manage_key")
      .single();
    if (data) inserted = data;
    else if (error?.code === "23P01")
      return json({ error: "Sorry, someone just took that time. Please pick another." }, 409);
    else if (error?.code !== "23505") {
      console.error("insert failed", error);
      return json({ error: "We couldn't save your booking. Please try again." }, 500);
    }
  }
  if (!inserted) return json({ error: "Please try again." }, 500);

  const when = `${prettyDay(day)}, ${hh(startHour)} – ${hh(startHour + hours)}`;
  const extrasText = extras.map((id) => EXTRAS[id].name).join(", ") || "None";
  const rows: [string, string][] = [
    ["Reference", ref],
    ["Session", session.name],
    ["When", when],
    ["Extras", extrasText],
    ["Total", `CHF ${total} (cash or TWINT at the studio)`],
    ["Name", name],
    ["Email", email],
    ["Phone", phone],
    ["Artist / project", project || "—"],
    ["First time here", firstTime || "—"],
    ["Notes", notes || "—"],
  ];
  const table = `<table cellpadding="6" style="border-collapse:collapse;font:14px Arial,sans-serif">${rows
    .map(([k, v]) => `<tr><td style="color:#666">${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`)
    .join("")}</table>`;

  const notify = (Deno.env.get("NOTIFY_EMAIL") || Deno.env.get("GMAIL_USER") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const studioMail = await sendEmail(
    notify,
    `New booking ${ref}: ${session.name}, ${when}`,
    `<p style="font:14px Arial,sans-serif">New booking request from the website. Reply to this email to reach ${esc(name)}.</p>${table}`,
    email,
  );
  if (!studioMail.ok) console.error("studio email failed", studioMail.error);

  const customerMail = await sendEmail(
    [email],
    `We've got your booking request (${ref})`,
    `<div style="font:14px Arial,sans-serif;max-width:560px">
      <p>Hi ${esc(name)},</p>
      <p>Thanks for booking with Nile Flow House. We've got your request and will confirm your slot shortly.</p>
      ${table}
      <p>Nothing is paid online. You pay at the studio after your session, in cash or by TWINT.</p>
      <p>Need to change something? Just reply to this email. Cancelling is free up to 48 hours before your start time.</p>
      <p>Nile Flow House</p>
    </div>`,
    notify[0],
  );
  if (!customerMail.ok) console.error("customer email failed", customerMail.error);

  return json({ ok: true, ref, emailed: studioMail.ok });
});
