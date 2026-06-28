import { createClient } from "@supabase/supabase-js";

// These env vars must be set in .env.local (see .env.example).
// Without them the app starts but all auth calls will fail immediately.
const SUPABASE_URL      = import.meta.env.VITE_SUPABASE_URL      as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    "[Ayven] Supabase is not configured.\n" +
    "Copy .env.example → .env.local and add your project URL and anon key.\n" +
    "Get them from: https://supabase.com/dashboard → Project Settings → API"
  );
}

export const supabase = createClient(
  SUPABASE_URL      ?? "https://placeholder.supabase.co",
  SUPABASE_ANON_KEY ?? "placeholder-anon-key",
);
