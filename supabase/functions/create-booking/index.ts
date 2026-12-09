// Nile Flow House: create a booking request and email the studio + customer.
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   RESEND_API_KEY   Resend API key
//   NOTIFY_EMAIL     where every booking is sent (comma-separated for several)
//   REPLY_TO_EMAIL   where customers' replies go, default bookings@nileflowhouse.com
//   FROM_EMAIL       sender on the Resend-verified domain mail.nileflowhouse.com,
//                    default "Nile Flow House <bookings@mail.nileflowhouse.com>"
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import opentype from "npm:opentype.js@1.3.4";

// Keep in sync with src/mocks/sessions.ts and src/lib/booking.ts
const SESSIONS: Record<string, { name: string; rate: number }> = {
  recording: { name: "Recording session", rate: 45 },
  podcast: { name: "Podcast & voiceover", rate: 60 },
  "dry-hire": { name: "Dry hire", rate: 40 },
};
// Fixed-price packages that book a real studio slot (keep in sync with src/lib/packages.ts).
// The slot is HOURS_PER_SONG hours per song; the price is per song, not per hour.
const PACKAGES: Record<string, { name: string; perSong: number }> = {
  "pkg-recording-mix": { name: "Recording + Mix/Master", perSong: 200 },
  "pkg-mix-master": { name: "Mix/Master session", perSong: 150 },
};
const HOURS_PER_SONG = 2;
const MAX_PACKAGE_SONGS = 4;
const EXTRAS: Record<string, { name: string; price: number }> = {
  tuning: { name: "Same-day vocal tuning", price: 40 },
  stems: { name: "Extra stems export", price: 20 },
  musician: { name: "Session musician (on request)", price: 0 },
};
// 0 = Sunday … 6 = Saturday
const OPEN_HOURS: Record<number, { open: number; close: number } | null> = {
  0: { open: 10, close: 22 },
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
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("FROM_EMAIL") ?? "Nile Flow House <bookings@mail.nileflowhouse.com>";
  if (!key || to.length === 0) return { ok: false, error: "email not configured" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, reply_to: replyTo }),
  });
  return { ok: res.ok, error: res.ok ? undefined : await res.text() };
}

// ---------- Customer email: "Your session pass" ticket ----------
const SITE = "https://nileflowhouse.com";
const TEXT_IMG = `${Deno.env.get("SUPABASE_URL") ?? "https://njlyuipjthihargeiqei.supabase.co"}/functions/v1/email-text`;
const ADDRESS = "Dolderstrasse 71, 8032 Zürich";
const MAPS_URL = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(ADDRESS);

function shortDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const wd = dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const mo = dt.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  return `${wd} ${d} ${mo} ${y}`;
}

function calendarUrl(o: { ref: string; title: string; day: string; startHour: number; hours: number }) {
  const ymd = o.day.replaceAll("-", "");
  const t = (h: number) => `${ymd}T${String(h).padStart(2, "0")}0000`;
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `${o.title} at Nile Flow House`,
    dates: `${t(o.startHour)}/${t(o.startHour + o.hours)}`,
    ctz: "Europe/Zurich",
    location: `Nile Flow House, ${ADDRESS}`,
    details: `Booking reference ${o.ref}. The studio is in the attic: follow the path to the door and ring the bell. Pay at the studio, cash or TWINT.`,
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const BRING: Record<string, string> = {
  recording: "Bring your lyrics, 2&ndash;3 reference tracks and any instrument you play.",
  podcast: "Bring your notes or script, and send your guests the address so they arrive on time.",
  "dry-hire": "Bring your project files on a drive and anything you want to plug in.",
  "pkg-recording-mix": "Bring your lyrics and the beat (stems if you have them), or send us the link before the day.",
  "pkg-mix-master": "Bring your stems as WAV files on a drive, or send us the link before the day so we can prepare.",
};

const EMAIL_PHOTOS: Record<string, { src: string; alt: string }> = {
  recording: { src: "email-recording.jpg", alt: "The attic studio at Nile Flow House" },
  podcast: { src: "email-podcast.jpg", alt: "The podcast lounge with microphones and sofa" },
  "dry-hire": { src: "email-dry-hire.jpg", alt: "The producer desk in the attic studio" },
};

// Bold Phudu text as images (drawn by the email-text function) so the ticket looks
// the same in Gmail and Outlook, which ignore web fonts. The font is only loaded
// here to measure each image's width; if it can't load, the email uses plain text.
const PHUDU_URL = "https://fonts.gstatic.com/s/phudu/v6/0FlJVPSHk0ya-7OUeO_U-Lwm7PkKNWvUSw.ttf";
let phudu: Promise<opentype.Font | null> | null = null;
function loadPhudu() {
  phudu ??= fetch(PHUDU_URL)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
    .then((b) => opentype.parse(b))
    .catch((e) => {
      console.error("Phudu font load failed", e);
      phudu = null;
      return null;
    });
  return phudu;
}

/** Same layout maths as supabase/functions/email-text. */
function measureText(font: opentype.Font, text: string, size: number, ls: number) {
  const k = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  let x = 0;
  glyphs.forEach((g, i) => {
    x += (g.advanceWidth ?? 0) * k;
    if (i < glyphs.length - 1) x += font.getKerningValue(g, glyphs[i + 1]) * k + ls;
  });
  const capH = ((font.tables.os2?.sCapHeight as number) || font.ascender * 0.7) * k;
  return { width: Math.ceil(x) + 2, height: Math.ceil(capH) + 4 };
}

// Big text is drawn as Phudu images (see boldImg); this Impact stack is the fallback when images are off.
const H = "font-family:'Phudu',Impact,Haettenschweiler,'Arial Narrow Bold','Arial Black',sans-serif;font-weight:800;text-transform:uppercase;";
const B = "font-family:Inter,Helvetica,Arial,sans-serif;";
const label = `${B}margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#6b6b73;`;

/** Text drawn as a Phudu image by email-text, with the same words (Impact stack) as alt text when images are off. */
function boldImg(font: opentype.Font | null | undefined, text: string, size: number, ls = 0, c = "0E0E10", b = "F4F4F6") {
  const t = text.toUpperCase();
  if (!font) return `<span style="${H}font-size:${size}px;line-height:1.15;letter-spacing:${ls}px;color:#${c};">${esc(t)}</span>`;
  const { width, height } = measureText(font, t, size, ls);
  const q = new URLSearchParams({ t, s: String(size), ls: String(ls), c, b });
  return `<img src="${TEXT_IMG}?${q.toString().replace(/\+/g, "%20")}" width="${width}" height="${height}" alt="${esc(t)}" style="display:inline-block;border:0;width:${width}px;height:${height}px;vertical-align:bottom;${H}font-size:${size}px;color:#${c};">`;
}

function ticketEmail(o: {
  sessionId: string; ref: string; firstName: string; session: string; day: string; startHour: number; hours: number;
  extras: string; total: number; font?: opentype.Font | null;
}) {
  const bold = (text: string, size: number, ls = 0, c = "0E0E10", b = "F4F4F6") => boldImg(o.font, text, size, ls, c, b);
  const cell = (k: string, v: string, big = false) =>
    `<td valign="top" width="50%" style="padding:0 12px 22px 0;"><p style="${label}">${k}</p><p style="margin:${big ? 8 : 6}px 0 0;${
      big ? "line-height:0;" : `${B}font-size:15px;font-weight:600;line-height:1.4;color:#0E0E10;`
    }">${big ? bold(v, 22) : v}</p></td>`;
  const photo = EMAIL_PHOTOS[o.sessionId] ?? EMAIL_PHOTOS.recording;
  const time = `${hh(o.startHour)} – ${hh(o.startHour + o.hours)}`;
  const cal = calendarUrl({ ref: o.ref, title: o.session, day: o.day, startHour: o.startHour, hours: o.hours });
  const bullet = (t: string) =>
    `<tr><td valign="top" width="22" style="${B}padding:0 0 10px;color:#5EC4B6;font-size:14px;font-weight:700;">&rarr;</td><td style="${B}padding:0 0 10px;font-size:14px;line-height:1.5;color:#C9C9D0;">${t}</td></tr>`;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light">
<title>Your session pass ${esc(o.ref)}</title>
<link href="https://fonts.googleapis.com/css2?family=Phudu:wght@700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  @media (max-width:620px){ .wrap{width:100%!important} .px{padding-left:20px!important;padding-right:20px!important} .h1{font-size:40px!important} .btn{display:block!important;width:100%!important;box-sizing:border-box!important;padding:0 0 10px!important} .big{font-size:24px!important} }
  a{color:#5EC4B6}
</style></head>
<body style="margin:0;padding:0;background:#18181B;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">You're booked: ${esc(shortDay(o.day))}, ${time} (${esc(o.ref)}). Pay at the studio, cash or TWINT.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#18181B" style="background:#18181B;">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">

  <tr><td align="center" style="padding:4px 0 26px;">
    <img src="${SITE}/images/email-brand.png" width="220" height="36" alt="Nile Flow House" style="display:block;border:0;width:220px;height:36px;">
  </td></tr>

  <tr><td align="center" class="px" style="padding:0 20px;">
    <h1 style="margin:0;font-size:0;line-height:0;"><img src="${SITE}/images/email-headline.png" width="600" alt="Your session pass" style="display:block;margin:0 auto;border:0;width:100%;max-width:600px;height:auto;color:#F4F4F6;font:800 40px Impact,'Arial Black',sans-serif;text-transform:uppercase;"></h1>
    <p style="${B}margin:16px auto 0;max-width:440px;font-size:15px;line-height:1.6;color:#C9C9D0;">Hi ${esc(o.firstName)}, you're booked and the time is yours. Keep this pass handy and show up a few minutes early.</p>
  </td></tr>

  <tr><td style="padding-top:32px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F4F6" style="background:#F4F4F6;border-radius:16px;overflow:hidden;">
      <tr><td style="padding:0;line-height:0;">
        <img src="${SITE}/images/${photo.src}" width="600" alt="${photo.alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:16px 16px 0 0;">
      </td></tr>
      <tr><td class="px" style="padding:22px 28px 0;">
        <span style="${B}display:inline-block;padding:6px 12px;border-radius:999px;background:#5EC4B6;color:#0E0E10;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">${esc(o.session)}</span>
      </td></tr>
      <tr><td class="px" style="padding:22px 28px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>${cell("Day", shortDay(o.day), true)}${cell("Time", time, true)}</tr>
          <tr>${cell("Extras", esc(o.extras))}${cell("Where", "Dolderstrasse 71, Zürich &middot; attic")}</tr>
        </table>
      </td></tr>
      <tr><td style="padding:0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="14" style="width:14px;line-height:0;font-size:0;"><img src="${SITE}/images/email-notch-left.png" width="14" height="28" alt="" style="display:block;border:0;"></td>
          <td style="padding:0 8px;"><div style="border-top:2px dashed #CFCFD4;height:0;line-height:0;font-size:0;">&nbsp;</div></td>
          <td width="14" style="width:14px;line-height:0;font-size:0;"><img src="${SITE}/images/email-notch-right.png" width="14" height="28" alt="" style="display:block;border:0;"></td>
        </tr></table>
      </td></tr>
      <tr><td class="px" style="padding:22px 28px 26px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="bottom"><p style="${label}">Reference</p><p style="margin:8px 0 0;line-height:0;">${bold(o.ref, 30, 2)}</p></td>
          <td valign="bottom" align="right"><p style="${label}">Pay at the studio</p><p style="margin:8px 0 0;line-height:0;">${bold(`CHF ${o.total}`, 30)}</p><p style="${B}margin:2px 0 0;font-size:12px;color:#6b6b73;">Cash or TWINT</p></td>
        </tr></table>
      </td></tr>
    </table>
  </td></tr>

  <tr><td style="padding-top:22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td class="btn" width="50%" style="padding-right:6px;"><a href="${esc(cal)}" style="${B}display:block;text-align:center;padding:15px 0;border-radius:999px;background:#5EC4B6;color:#0E0E10;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;">Add to calendar</a></td>
      <td class="btn" width="50%" style="padding-left:6px;"><a href="${MAPS_URL}" style="${B}display:block;text-align:center;padding:14px 0;border-radius:999px;border:1px solid #3a3a40;color:#F4F4F6;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;">Get directions</a></td>
    </tr></table>
  </td></tr>

  <tr><td style="padding-top:36px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #2c2c31;border-radius:16px;">
      <tr><td class="px" style="padding:24px 28px 16px;">
        <p style="margin:0 0 16px;line-height:0;">${bold("On the day", 18, 1, "F4F4F6", "18181B")}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          ${bullet(BRING[o.sessionId] ?? BRING.recording)}
          ${bullet("Follow the path to the attic door and ring the bell.")}
          ${bullet("You pay after your session, in cash or by TWINT. Nothing is charged online.")}
        </table>
      </td></tr>
    </table>
  </td></tr>

  <tr><td align="center" class="px" style="padding:26px 20px 0;${B}font-size:13px;line-height:1.6;color:#A8A8B0;">
    Need to change something? Just reply to this email. Moving or cancelling is free up to 48 hours before your start time.
  </td></tr>
  <tr><td align="center" style="padding:26px 20px 8px;${B}font-size:12px;line-height:1.7;color:#8b8b93;">
    Nile Flow House &middot; Recording studio &middot; Zurich<br>
    <a href="${SITE}" style="color:#5EC4B6;text-decoration:none;">nileflowhouse.com</a> &middot;
    <a href="https://instagram.com/nileflowhouse" style="color:#5EC4B6;text-decoration:none;">Instagram</a> &middot;
    <a href="https://wa.me/41795137064" style="color:#5EC4B6;text-decoration:none;">WhatsApp</a>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;
}

// ---------- Studio email: "New booking" alert to bookings@ ----------
function studioEmail(o: {
  sessionId: string; ref: string; session: string; day: string; startHour: number; hours: number; extras: string;
  total: number; name: string; email: string; phone: string; project: string; firstTime: string; notes: string;
  font?: opentype.Font | null;
}) {
  const bold = (text: string, size: number, ls = 0, c = "0E0E10", b = "F4F4F6") => boldImg(o.font, text, size, ls, c, b);
  const time = `${hh(o.startHour)} – ${hh(o.startHour + o.hours)}`;
  const digits = o.phone.replace(/\D/g, "");
  const first = o.name.split(/\s+/)[0];
  const big = (k: string, v: string) =>
    `<td valign="top" width="50%" style="padding:0 12px 20px 0;"><p style="${label}">${k}</p><p style="margin:8px 0 0;line-height:0;">${bold(v, 22)}</p></td>`;
  const row = (k: string, v: string) =>
    `<tr><td valign="top" width="130" style="${B}padding:0 12px 12px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#6b6b73;">${k}</td><td style="${B}padding:0 0 12px;font-size:15px;line-height:1.45;font-weight:600;color:#0E0E10;">${v}</td></tr>`;
  const btn = (href: string, text: string, primary = false) =>
    `<td class="btn" style="padding:0 6px 8px 0;"><a href="${esc(href)}" style="${B}display:inline-block;padding:12px 18px;border-radius:999px;${
      primary ? "background:#5EC4B6;color:#0E0E10;" : "border:1px solid #CFCFD4;color:#0E0E10;"
    }text-decoration:none;font-weight:700;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;">${text}</a></td>`;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light">
<title>New booking ${esc(o.ref)}</title>
<style>
  @media (max-width:620px){ .wrap{width:100%!important} .px{padding-left:20px!important;padding-right:20px!important} .btn{display:block!important;padding:0 0 8px!important} .btn a{display:block!important;text-align:center!important} }
  a{color:#0E0E10}
</style></head>
<body style="margin:0;padding:0;background:#18181B;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.name)} booked ${esc(o.session)}: ${esc(shortDay(o.day))}, ${time}, CHF ${o.total}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#18181B" style="background:#18181B;">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">

  <tr><td style="padding:0 4px 22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td><img src="${SITE}/images/email-brand.png" width="220" height="36" alt="Nile Flow House" style="display:block;border:0;width:220px;height:36px;"></td>
      <td align="right" style="${B}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#5EC4B6;">Studio alert</td>
    </tr></table>
  </td></tr>

  <tr><td class="px" style="padding:0 4px 20px;">
    <p style="margin:0;line-height:0;">${bold("New booking", 40, 0, "F4F4F6", "18181B")}</p>
    <p style="${B}margin:12px 0 0;font-size:15px;line-height:1.6;color:#C9C9D0;">${esc(o.name)} booked a ${esc(o.session.toLowerCase())}. It's confirmed automatically and already in the admin calendar.</p>
  </td></tr>

  <tr><td>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F4F6" style="background:#F4F4F6;border-radius:16px;">
      <tr><td class="px" style="padding:24px 28px 4px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td><span style="${B}display:inline-block;padding:6px 12px;border-radius:999px;background:#5EC4B6;color:#0E0E10;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">${esc(o.session)}</span></td>
          <td align="right" style="line-height:0;">${bold(o.ref, 18, 2)}</td>
        </tr></table>
      </td></tr>
      <tr><td class="px" style="padding:20px 28px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>${big("Day", shortDay(o.day))}${big("Time", time)}</tr>
          <tr>${big("To pay", `CHF ${o.total}`)}<td valign="top" width="50%" style="padding:0 0 20px;"><p style="${label}">Extras</p><p style="${B}margin:8px 0 0;font-size:15px;font-weight:600;line-height:1.4;color:#0E0E10;">${esc(o.extras)}</p></td></tr>
        </table>
      </td></tr>
      <tr><td style="padding:0 28px;"><div style="border-top:2px dashed #CFCFD4;height:0;line-height:0;font-size:0;">&nbsp;</div></td></tr>
      <tr><td class="px" style="padding:22px 28px 10px;">
        <p style="${label}margin-bottom:14px;">Customer</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${row("Name", esc(o.name))}
          ${row("Email", `<a href="mailto:${esc(o.email)}" style="color:#0E0E10;">${esc(o.email)}</a>`)}
          ${row("Phone", `<a href="tel:+${digits}" style="color:#0E0E10;">${esc(o.phone)}</a>`)}
          ${row("Artist / project", esc(o.project || "—"))}
          ${row("First time here", esc(o.firstTime || "—"))}
          ${row("Notes", esc(o.notes || "—").replace(/\n/g, "<br>"))}
        </table>
      </td></tr>
      <tr><td class="px" style="padding:6px 28px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          ${btn(`mailto:${o.email}?subject=${encodeURIComponent(`Your booking ${o.ref} at Nile Flow House`)}`, `Email ${esc(first)}`, true)}
          ${btn(`tel:+${digits}`, "Call")}
          ${btn(`https://wa.me/${digits}`, "WhatsApp")}
        </tr></table>
      </td></tr>
    </table>
  </td></tr>

  <tr><td style="padding-top:18px;">
    <a href="${SITE}/admin" style="${B}display:block;text-align:center;padding:15px 0;border-radius:999px;border:1px solid #3a3a40;color:#F4F4F6;text-decoration:none;font-weight:700;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;">Open the studio admin</a>
  </td></tr>
  <tr><td align="center" class="px" style="padding:22px 20px 4px;${B}font-size:12px;line-height:1.7;color:#8b8b93;">
    Hitting Reply writes straight to ${esc(o.name)}.<br>Nile Flow House &middot; bookings@nileflowhouse.com
  </td></tr>

</table>
</td></tr></table>
</body></html>`;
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
  const pkg = PACKAGES[sessionId];
  const session = SESSIONS[sessionId] ?? (pkg ? { name: pkg.name, rate: 0 } : undefined);
  const day = str(input.date, 10);
  const startHour = Number(input.startHour);
  const songs = pkg ? Math.min(MAX_PACKAGE_SONGS, Math.max(1, Math.floor(Number(input.songs) || 1))) : 0;
  // packages: the length comes from the song count, never from the browser
  const hours = pkg ? songs * HOURS_PER_SONG : Number(input.hours);
  const extras = pkg ? [] : Array.isArray(input.extras)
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

  const total = pkg
    ? pkg.perSong * songs
    : session.rate * hours + extras.reduce((sum, id) => sum + EXTRAS[id].price, 0);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // Banned customers (Customers and bans in /admin) can't book online.
  const phoneDigits = phone.replace(/\D/g, "");
  const { data: blocked } = await supabase.from("blocked_contacts").select("email, phone");
  if ((blocked ?? []).some((b) =>
    (b.email && b.email.toLowerCase() === email.toLowerCase()) ||
    (b.phone && b.phone.replace(/\D/g, "") === phoneDigits)
  )) return json({ error: "We can't take this booking online. Please call the studio." }, 403);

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
        status: "confirmed",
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
  const extrasText = pkg
    ? `${songs} ${songs === 1 ? "song" : "songs"}, mix and master included`
    : extras.map((id) => EXTRAS[id].name).join(", ") || "None";

  const studioInbox = (Deno.env.get("NOTIFY_EMAIL") || "bookings@nileflowhouse.com")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  // Admins who switched this email on in Team and password get their own copy.
  const { data: optedIn } = await supabase.from("admins").select("email").eq("notify_bookings", true);
  const notify = [...new Set([...studioInbox, ...(optedIn ?? []).map((a) => a.email as string)].map((e) => e.toLowerCase()))];

  const font = await loadPhudu();
  const studioMail = await sendEmail(
    notify,
    `New booking ${ref}: ${session.name}, ${when}`,
    studioEmail({
      sessionId, ref, session: session.name, day, startHour, hours, extras: extrasText, total,
      name, email, phone, project, firstTime, notes, font,
    }),
    email,
  );
  if (!studioMail.ok) console.error("studio email failed", studioMail.error);

  const customerMail = await sendEmail(
    [email],
    `Booking confirmed: ${session.name}, ${shortDay(day)} at ${hh(startHour)}`,
    ticketEmail({
      sessionId,
      ref,
      firstName: name.split(/\s+/)[0],
      session: session.name,
      day,
      startHour,
      hours,
      extras: extrasText,
      total,
      font,
    }),
    Deno.env.get("REPLY_TO_EMAIL") || "bookings@nileflowhouse.com",
  );
  if (!customerMail.ok) console.error("customer email failed", customerMail.error);

  return json({ ok: true, ref, emailed: studioMail.ok });
});
