import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/lib/supabase/database.types";

// Browser-side Supabase client. Use in `"use client"` components and hooks.
// Server Components / Route Handlers will get their own client in a follow-up
// (`server.ts` with cookie wiring) once we start hitting the DB from RSCs.
//
// `createBrowserClient` reads cookies from `document.cookie`, so RLS works
// the moment the user signs in via supabase-js — no manual token plumbing.

let _client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function getSupabaseClient() {
  if (_client) return _client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase env vars missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    );
  }

  _client = createBrowserClient<Database>(url, anonKey);
  return _client;
}
