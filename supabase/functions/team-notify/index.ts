// Nile Flow House: tell the rest of the team when an admin adds or removes a hold or booking.
// Deploy with "Verify JWT" ON (only signed-in admins call it, right after saving in /admin).
// Uses the same Resend secrets as create-booking: RESEND_API_KEY, FROM_EMAIL.
//
// Body: { event: "added", id } for a new hold/booking (read back from the database),
//       { event: "removed", booking } for one that was just deleted (the row is gone).
// Emails every other admin who has "Holds and bookings by the team" on (admins.notify_team).

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

const SITE = "https://nileflowhouse.com";
const B = "font-family:Inter,Helvetica,Arial,sans-serif;";
const H = "font-family:'Phudu',Impact,Haettenschweiler,'Arial Narrow Bold','Arial Black',sans-serif;font-weight:800;text-transform:uppercase;";

interface Booking {
  ref: string;
  session_name: string;
  day: string;
  start_hour: number;
  hours: number;
  total_chf: number;
  payment: string;
  name: string;
  email: string;
  phone: string | null;
  project: string | null;
  notes: string | null;
}

function shortDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return `${dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })} ${d} ${dt.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}`;
}

async function sendEmail(to: string[], subject: string, html: string, replyTo?: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("FROM_EMAIL") ?? "Nile Flow House <bookings@mail.nileflowhouse.com>";
  if (!key || to.length === 0) return { ok: false, error: "email not configured" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    // one email per person, so nobody sees the others' addresses
    body: JSON.stringify({ from, to, subject, html, reply_to: replyTo }),
  });
  return { ok: res.ok, error: res.ok ? undefined : await res.text() };
}

/** The team email: dark page, light card, amber for holds, teal for customer bookings. */
function teamEmail(o: { event: "added" | "removed"; b: Booking; by: string; byPhone: string | null; color: string }) {
  const { b, by } = o;
  const hold = b.payment === "admin_hold";
  const accent = hold ? o.color : "#5EC4B6";
  const time = `${hh(b.start_hour)} – ${hh(b.start_hour + b.hours)}`;
  const removed = o.event === "removed";
  const title = removed ? (hold ? "Hold removed" : "Booking removed") : hold ? "Studio hold" : "New booking";
  const intro = removed
    ? `${esc(by)} removed ${hold ? "a studio hold" : `${esc(b.name)}'s booking`}. The time is free again.`
    : hold
      ? `${esc(by)} is holding the studio. Please don't book anything over this time.`
      : `${esc(by)} added a booking for ${esc(b.name)} in the admin.`;
  const label = `${B}margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#6b6b73;`;
  const big = (k: string, v: string) =>
    `<td valign="top" width="50%" style="padding:0 12px 20px 0;"><p style="${label}">${k}</p><p style="margin:6px 0 0;${H}font-size:24px;line-height:1.1;color:#0E0E10;${removed ? "text-decoration:line-through;" : ""}">${esc(v)}</p></td>`;
  const row = (k: string, v: string) =>
    `<tr><td valign="top" width="120" style="${B}padding:0 12px 12px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#6b6b73;">${k}</td><td style="${B}padding:0 0 12px;font-size:15px;line-height:1.45;font-weight:600;color:#0E0E10;">${v}</td></tr>`;
  const digits = (o.byPhone ?? "").replace(/\D/g, "");
  const rows = hold
    ? [
        row("Held by", esc(by) + (o.byPhone ? ` · <a href="tel:+${digits}" style="color:#0E0E10;">${esc(o.byPhone)}</a>` : "")),
        row("For", esc(b.project || "Studio hold")),
        ...(b.notes ? [row("Note", esc(b.notes).replace(/\n/g, "<br>"))] : []),
      ]
    : [
        row("Customer", esc(b.name)),
        row("Session", esc(b.session_name)),
        row("To pay", `CHF ${b.total_chf} at the studio`),
        ...(b.phone ? [row("Phone", `<a href="tel:+${b.phone.replace(/\D/g, "")}" style="color:#0E0E10;">${esc(b.phone)}</a>`)] : []),
        row("Added by", esc(by)),
      ];

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light">
<title>${esc(title)}</title>
<style>@media (max-width:620px){ .wrap{width:100%!important} .px{padding-left:20px!important;padding-right:20px!important} }</style></head>
<body style="margin:0;padding:0;background:#18181B;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(title)}: ${esc(shortDay(b.day))}, ${time} · ${esc(hold ? b.project || "Studio hold" : b.name)} · by ${esc(by)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#18181B" style="background:#18181B;">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">

  <tr><td style="padding:0 4px 22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td><img src="${SITE}/images/email-brand.png" width="220" height="36" alt="Nile Flow House" style="display:block;border:0;width:220px;height:36px;"></td>
      <td align="right" style="${B}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${accent};">Team update</td>
    </tr></table>
  </td></tr>

  <tr><td class="px" style="padding:0 4px 20px;">
    <p style="margin:0;${H}font-size:38px;line-height:1.05;color:#F4F4F6;">${esc(title)}</p>
    <p style="${B}margin:12px 0 0;font-size:15px;line-height:1.6;color:#C9C9D0;">${intro}</p>
  </td></tr>

  <tr><td>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F4F6" style="background:#F4F4F6;border-radius:16px;overflow:hidden;">
      <tr><td height="6" style="height:6px;line-height:6px;font-size:0;background:${accent};border-radius:16px 16px 0 0;">&nbsp;</td></tr>
      <tr><td class="px" style="padding:22px 28px 4px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td><span style="${B}display:inline-block;padding:6px 12px;border-radius:999px;background:${accent};color:#0E0E10;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">${hold ? "Studio hold" : esc(b.session_name)}</span></td>
          <td align="right" style="${B}font-size:13px;font-weight:700;letter-spacing:2px;color:#6b6b73;">${esc(b.ref)}</td>
        </tr></table>
      </td></tr>
      <tr><td class="px" style="padding:18px 28px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${big("Day", shortDay(b.day))}${big("Time", time)}</tr></table>
      </td></tr>
      <tr><td style="padding:0 28px;"><div style="border-top:2px dashed #CFCFD4;height:0;line-height:0;font-size:0;">&nbsp;</div></td></tr>
      <tr><td class="px" style="padding:20px 28px 10px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join("")}</table>
      </td></tr>
    </table>
  </td></tr>

  <tr><td style="padding-top:18px;">
    <a href="${SITE}/admin?tab=calendar" style="${B}display:block;text-align:center;padding:15px 0;border-radius:999px;background:#5EC4B6;color:#0E0E10;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;">Open the calendar</a>
  </td></tr>
  <tr><td align="center" class="px" style="padding:22px 20px 4px;${B}font-size:12px;line-height:1.7;color:#8b8b93;">
    Replying writes to ${esc(by)}. Don't want these? Switch off "Holds and bookings by the team" in Team and password.<br>Nile Flow House &middot; studio admin
  </td></tr>

</table>
</td></tr></table>
</body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    auth: { persistSession: false },
  });
  const { data: ok } = await asCaller.rpc("is_admin");
  if (ok !== true) return json({ error: "Admins only" }, 403);
  const { data: me } = await asCaller.auth.getUser();
  const myEmail = (me.user?.email ?? "").toLowerCase();

  let input: { event?: string; id?: string; booking?: Booking };
  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const event = input.event === "removed" ? "removed" : "added";

  let b: Booking | null = null;
  if (event === "added" && typeof input.id === "string") {
    // read through the caller's own access, so only real rows they can see are announced
    const { data } = await asCaller.from("bookings").select("*").eq("id", input.id).maybeSingle();
    b = data as Booking | null;
  } else if (event === "removed" && input.booking && typeof input.booking.day === "string") {
    const x = input.booking;
    b = {
      ref: String(x.ref ?? "").slice(0, 20), session_name: String(x.session_name ?? "").slice(0, 80),
      day: String(x.day).slice(0, 10), start_hour: Number(x.start_hour) || 0, hours: Number(x.hours) || 1,
      total_chf: Number(x.total_chf) || 0, payment: String(x.payment ?? ""), name: String(x.name ?? "").slice(0, 120),
      email: String(x.email ?? ""), phone: x.phone ? String(x.phone).slice(0, 40) : null,
      project: x.project ? String(x.project).slice(0, 200) : null, notes: null,
    };
  }
  if (!b || !/^\d{4}-\d{2}-\d{2}$/.test(b.day)) return json({ error: "Booking not found" }, 404);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: team } = await admin.from("admins").select("email, name, phone, color, notify_team");
  const self = (team ?? []).find((a) => a.email.toLowerCase() === myEmail);
  const by = self?.name?.trim() || myEmail.split("@")[0];
  const to = (team ?? []).filter((a) => a.notify_team !== false && a.email.toLowerCase() !== myEmail).map((a) => a.email as string);
  if (to.length === 0) return json({ ok: true, sent: 0 });

  const hold = b.payment === "admin_hold";
  const when = `${shortDay(b.day)}, ${hh(b.start_hour)}–${hh(b.start_hour + b.hours)}`;
  const subject = event === "removed"
    ? `${by} freed ${when} (${hold ? "hold removed" : `${b.name}'s booking removed`})`
    : hold
      ? `${by} is holding the studio: ${when}`
      : `${by} booked ${b.name}: ${when}`;
  const html = teamEmail({ event, b, by, byPhone: self?.phone ?? null, color: self?.color || "#f2c14e" });

  let sent = 0;
  for (const email of to) {
    const r = await sendEmail([email], subject, html, myEmail || undefined);
    if (r.ok) sent += 1;
    else console.error("team email failed", email, r.error);
  }
  return json({ ok: true, sent });
});
