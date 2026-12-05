// Nile Flow House: save an "Ask about a project" request and email the studio + customer.
// Deploy with "Verify JWT" off (the public quote form calls it).
// Uses the same secrets as create-booking: RESEND_API_KEY, NOTIFY_EMAIL, REPLY_TO_EMAIL, FROM_EMAIL.

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const str = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const SITE = "https://nileflowhouse.com";
const B = "font-family:Inter,Helvetica,Arial,sans-serif;";
const H = "font-family:'Phudu',Impact,Haettenschweiler,'Arial Narrow Bold','Arial Black',sans-serif;font-weight:800;text-transform:uppercase;";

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

/** Dark card email shared by the studio alert and the customer receipt. */
function shell(title: string, intro: string, rows: [string, string][], footer: string) {
  const row = ([k, v]: [string, string]) =>
    `<tr><td valign="top" width="130" style="${B}padding:0 12px 12px 0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#6b6b73;">${k}</td><td style="${B}padding:0 0 12px;font-size:15px;line-height:1.45;font-weight:600;color:#0E0E10;">${v}</td></tr>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#18181B;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#18181B" style="background:#18181B;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;">
  <tr><td style="padding:0 4px 22px;"><img src="${SITE}/images/email-brand.png" width="220" height="36" alt="Nile Flow House" style="display:block;border:0;width:220px;height:36px;"></td></tr>
  <tr><td style="padding:0 4px 20px;"><p style="margin:0;${H}font-size:34px;line-height:1.05;color:#F4F4F6;">${esc(title)}</p>
    <p style="${B}margin:12px 0 0;font-size:15px;line-height:1.6;color:#C9C9D0;">${intro}</p></td></tr>
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F4F6" style="background:#F4F4F6;border-radius:16px;">
    <tr><td style="padding:24px 28px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.map(row).join("")}</table></td></tr>
  </table></td></tr>
  <tr><td align="center" style="padding:22px 20px 4px;${B}font-size:12px;line-height:1.7;color:#8b8b93;">${footer}</td></tr>
</table></td></tr></table></body></html>`;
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
  if (str(input.company_alt)) return json({ ok: true, ref: "Q-0000" }); // honeypot

  const name = str(input.name, 120);
  const email = str(input.email, 200);
  const phone = str(input.phone, 40);
  const service = str(input.service, 80);
  const amount = str(input.scope, 200);
  const deadlineRaw = str(input.deadline, 10);
  const deadline = /^\d{4}-\d{2}-\d{2}$/.test(deadlineRaw) ? deadlineRaw : null;
  const filesLink = str(input.file_link, 500);
  const references = str(input.references, 500);
  const budget = str(input.budget, 60);
  const message = str(input.message, 4000);

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    return json({ error: "Please check your name and email." }, 400);
  if (!message && !service) return json({ error: "Tell us a little about the project." }, 400);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Banned customers get a polite answer and nothing is saved or sent.
  const digits = phone.replace(/\D/g, "");
  const { data: blocked } = await supabase.from("blocked_contacts").select("email, phone");
  if ((blocked ?? []).some((b) =>
    (b.email && b.email.toLowerCase() === email.toLowerCase()) ||
    (b.phone && digits && b.phone.replace(/\D/g, "") === digits)
  )) return json({ error: "We can't take this request online. Please call the studio." }, 403);

  let ref = "";
  let saved = false;
  for (let attempt = 0; attempt < 5 && !saved; attempt += 1) {
    ref = `Q-${1000 + Math.floor(Math.random() * 9000)}`;
    const { error } = await supabase.from("quotes").insert({
      ref, service: service || null, name, email, phone: phone || null, amount: amount || null, deadline,
      files_link: filesLink || null, references_: references || null, budget: budget || null, message: message || null,
    });
    if (!error) saved = true;
    else if (error.code !== "23505") {
      console.error("quote insert failed", error);
      return json({ error: "We couldn't send that just now. Please email bookings@nileflowhouse.com." }, 500);
    }
  }
  if (!saved) return json({ error: "Please try again." }, 500);

  const link = (u: string) => (/^https?:\/\//i.test(u) ? `<a href="${esc(u)}" style="color:#0E0E10;">${esc(u)}</a>` : esc(u));
  const rows: [string, string][] = [
    ["Reference", esc(ref)],
    ["Service", esc(service || "—")],
    ["Name", esc(name)],
    ["Email", `<a href="mailto:${esc(email)}" style="color:#0E0E10;">${esc(email)}</a>`],
    ["Phone", phone ? `<a href="tel:+${digits}" style="color:#0E0E10;">${esc(phone)}</a>` : "—"],
    ["Songs / minutes", esc(amount || "—")],
    ["Deadline", esc(deadline ?? "—")],
    ["Files", filesLink ? link(filesLink) : "—"],
    ["References", esc(references || "—")],
    ["Budget", esc(budget || "—")],
    ["Message", esc(message || "—").replace(/\n/g, "<br>")],
  ];

  const studioInbox = (Deno.env.get("NOTIFY_EMAIL") || "bookings@nileflowhouse.com").split(",").map((s) => s.trim()).filter(Boolean);
  // Admins who switched this email on in Team and password get their own copy.
  const { data: optedIn } = await supabase.from("admins").select("email").eq("notify_quotes", true);
  const notify = [...new Set([...studioInbox, ...(optedIn ?? []).map((a) => a.email as string)].map((e) => e.toLowerCase()))];
  const studio = await sendEmail(
    notify,
    `New quote request ${ref}: ${service || "project"} from ${name}`,
    shell("New quote request", `${esc(name)} asked about a project. Listen to the files, then reply with a fixed price. It's also in the studio admin under Quote requests.`, rows,
      `Hitting Reply writes straight to ${esc(name)}.<br><a href="${SITE}/admin" style="color:#5EC4B6;">Open the studio admin</a>`),
    email,
  );
  if (!studio.ok) console.error("studio quote email failed", studio.error);

  const customer = await sendEmail(
    [email],
    `Thanks, we got your project details`,
    shell("We got your project", `Hi ${esc(name.split(/\s+/)[0])}, thanks for the details. We'll listen first and reply with a fixed price, usually within one working day.`,
      rows.filter(([k]) => ["Reference", "Service", "Songs / minutes", "Deadline", "Budget"].includes(k)),
      `Need to add something? Just reply to this email.<br>Nile Flow House &middot; <a href="${SITE}" style="color:#5EC4B6;">nileflowhouse.com</a>`),
    Deno.env.get("REPLY_TO_EMAIL") || "bookings@nileflowhouse.com",
  );
  if (!customer.ok) console.error("customer quote email failed", customer.error);

  return json({ ok: true, ref });
});
