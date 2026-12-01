/**
 * Supabase project for bookings (org NileFlowHouse). Both values are public by
 * design: the publishable key only allows what row-level security allows.
 * Leave them empty and the booking page falls back to the Readdy form.
 */
export const SUPABASE_URL = "https://njlyuipjthihargeiqei.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_K7dqHTlkJxfQm9uadsUuaQ_elUGRY7M";

export const backendReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export function functionUrl(name: string): string {
  return `${SUPABASE_URL}/functions/v1/${name}`;
}

export function supabaseHeaders(): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  };
}
