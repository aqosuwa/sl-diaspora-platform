import { createClient } from "@supabase/supabase-js";

// Set these in .env.local (see .env.example) or as GitHub repository variables.
// The anon key is meant to be public: what it can do is limited by the access
// rules in supabase/schema.sql.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const backendEnabled = Boolean(url && anonKey);

export const supabase = backendEnabled
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // PKCE puts the code in ?code=, which works with the hash router.
        flowType: "pkce",
      },
    })
  : null;

// Where email links (confirm account, reset password) send people back to.
export function siteUrl() {
  return `${window.location.origin}${window.location.pathname}`;
}
