"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { getSupabaseClient } from "@/lib/supabase/client";
import { useAuthSession } from "@/lib/use-auth-session";

// Session-aware auth CTA shared by the student and employer navs. Renders as
// a direct child of `.top-nav` so the capsule-nav media queries in
// globals.css (`.top-nav > .logout-btn`, `.top-nav > .login-btn`) keep
// working for both variants.
//
// Sign-out runs client-side (not the `signOut` server action) on purpose:
// `supabase.auth.signOut()` fires SIGNED_OUT through `useAuthSession`
// synchronously with clearing the auth cookies, so the button flips to
// "Log In" immediately; `router.refresh()` then re-runs the server layouts
// against the now-empty cookie jar.
export default function AuthButton({
  onNavigate,
}: {
  /** Called when the button navigates — lets the navs close their mobile menu. */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { status, isSignedIn } = useAuthSession();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    if (isPending) return;
    startTransition(async () => {
      await getSupabaseClient().auth.signOut();
      onNavigate?.();
      router.push("/signin");
      router.refresh();
    });
  };

  // Pre-hydration / first paint: hold the slot open so the capsule nav
  // doesn't reflow when the real state lands, but show nothing.
  if (status === "loading") {
    return (
      <span
        className="logout-btn"
        style={{ visibility: "hidden" }}
        aria-hidden="true"
      >
        Log Out
      </span>
    );
  }

  if (!isSignedIn) {
    return (
      <Link
        href="/signin"
        id="loginBtn"
        className="login-btn"
        onClick={onNavigate}
      >
        Log In
      </Link>
    );
  }

  return (
    <button
      type="button"
      id="logoutBtn"
      className="logout-btn"
      onClick={handleLogout}
      disabled={isPending}
    >
      Log Out
    </button>
  );
}
