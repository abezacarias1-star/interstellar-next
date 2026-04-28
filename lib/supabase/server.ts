import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

import type { Database } from "@/lib/supabase/database.types";

// Server-side Supabase client. Use in Server Components, Route Handlers,
// and Server Actions. Cookies are read/written through `next/headers` so
// the auth session round-trips correctly during SSR.
//
// Note: `cookies()` returns a ReadonlyRequestCookies in Server Components;
// the `set` calls below will throw there. We swallow those errors because
// the middleware will refresh the session on the next request anyway.

export async function getSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase env vars missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // `set` is unavailable in Server Components. Middleware refreshes
          // the session, so it's safe to ignore here.
        }
      },
    },
  });
}
