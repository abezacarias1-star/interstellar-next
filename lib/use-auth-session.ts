"use client";

import { useEffect, useState } from "react";

import type { Session } from "@supabase/supabase-js";

import { getSupabaseClient } from "@/lib/supabase/client";

export type AuthStatus = "loading" | "signed-in" | "signed-out";

// Live view of the browser Supabase session for client components (nav auth
// button, etc.). Starts as "loading" on both server and client so SSR markup
// matches the first client render — the real session state arrives in an
// effect, after hydration. `onAuthStateChange` keeps every subscriber in sync
// the moment auth changes (sign-in, sign-out, token refresh, other tabs), so
// no hard refresh is needed for the UI to flip.
export function useAuthSession(): {
  session: Session | null;
  status: AuthStatus;
  isSignedIn: boolean;
} {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    const supabase = getSupabaseClient();
    let cancelled = false;

    const apply = (next: Session | null) => {
      if (cancelled) return;
      setSession(next);
      setStatus(next ? "signed-in" : "signed-out");
    };

    // Seed from the cookie-backed session, then stay subscribed. supabase-js
    // also emits INITIAL_SESSION through the listener; applying both is
    // idempotent and covers clients where one fires before the other.
    supabase.auth.getSession().then(({ data }) => apply(data.session));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => apply(next));

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return { session, status, isSignedIn: status === "signed-in" };
}
