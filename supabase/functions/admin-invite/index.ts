// Nile Flow House: an owner invites a new admin from Team and password.
// Deploy with "Verify JWT" ON (only signed-in admins call it).
// Needs no extra secrets: SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are built in.
//
// 1. checks the caller is an owner (public.is_owner(), which also needs the email code)
// 2. adds the email to public.admins
// 3. Supabase sends the "You have been invited" email; the link opens /admin where they set a password

import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const SITE = "https://nileflowhouse.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: isOwner, error: ownerError } = await asCaller.rpc("is_owner");
  if (ownerError || isOwner !== true) return json({ error: "Only an owner can invite people." }, 403);
  const { data: me } = await asCaller.auth.getUser();
  const inviterEmail = me.user?.email ?? "";

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const email = str(input.email).toLowerCase();
  const name = str(input.name, 80);
  const role = input.role === "owner" ? "owner" : "admin";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Check the email address." }, 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const { data: existing } = await admin.from("admins").select("email").ilike("email", email).maybeSingle();
  if (existing) return json({ error: "That person already has access." }, 409);

  const { error: insertError } = await admin.from("admins").insert({ email, name: name || null, role });
  if (insertError) {
    console.error("admins insert failed", insertError);
    return json({ error: "Couldn't add them. Try again." }, 500);
  }

  const redirectTo = `${SITE}/admin`;
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { name } });
  let emailed = !inviteError;
  if (inviteError) {
    // Already has a login (for example a customer account): send a password link instead.
    const { error: resetError } = await admin.auth.resetPasswordForEmail(email, { redirectTo });
    emailed = !resetError;
    if (resetError) console.error("invite failed", inviteError, resetError);
  }

  const { data: inviter } = await admin.from("admins").select("name").ilike("email", inviterEmail).maybeSingle();
  await admin.from("activity_log").insert({
    actor: inviter?.name || inviterEmail.split("@")[0],
    email: inviterEmail,
    action: "team",
    summary: `Invited ${name || email} as ${role === "owner" ? "an owner" : "an admin"}`,
  });

  return json({ ok: true, emailed });
});
