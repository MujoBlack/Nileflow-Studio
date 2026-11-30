/**
 * Supabase project for bookings. Both values are public by design (the anon
 * key only allows what the database's row-level security allows).
 * Leave them empty and the booking page falls back to the Readdy form.
 */
export const SUPABASE_URL = "";
export const SUPABASE_ANON_KEY = "";

export const backendReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export function functionUrl(name: string): string {
  return `${SUPABASE_URL}/functions/v1/${name}`;
}

export function supabaseHeaders(): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
  };
}
