"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import AuthButton from "@/components/nav/AuthButton";
import { useAuthSession } from "@/lib/use-auth-session";
import { User } from "lucide-react";
import Icon from "@/components/ui/Icon";
import { faIcon } from "@/components/ui/icon-map";

// Account links shown above the auth action. Routes are placeholders until
// their pages ship in a later phase (same convention as the nav links).
const MENU_LINKS = [
  { href: "/employer/company", label: "Company Profile", icon: "fa-building" },
  { href: "/employer/settings", label: "Settings", icon: "fa-gear" },
];

// "Acme Recruiting" -> "AR", "jane.doe@acme.com" -> "JD", "casey" -> "CA".
// Returns null when there's nothing to derive from (signed out / loading),
// which falls back to the generic user icon.
function deriveInitials(name: string | null | undefined): string | null {
  if (!name) return null;
  const source = name.includes("@") ? name.split("@")[0]! : name;
  const words = source.replace(/[._-]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || !words[0]) return null;
  const first = words[0][0]!;
  const second = words.length > 1 ? words[1]![0] : words[0][1];
  return `${first}${second ?? ""}`.toUpperCase();
}

// Circular avatar + glassmorphism dropdown for the employer nav. Replaces the
// standalone auth pill: account links live in the menu, and AuthButton (the
// session-aware Log In / Log Out toggle) is the final menu row, so the auth
// logic stays in one place.
export default function EmployerProfileMenu() {
  const { session } = useAuthSession();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Light-dismiss: close on any press outside the menu, or on Escape.
  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);

  const metadata = session?.user?.user_metadata as
    | { username?: string }
    | undefined;
  const email = session?.user?.email;
  const initials = deriveInitials(metadata?.username ?? email);

  return (
    <div className="profile-menu" ref={rootRef}>
      <button
        type="button"
        className="profile-avatar"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="employerProfileDropdown"
        onClick={() => setOpen((value) => !value)}
      >
        {initials ? (
          <span aria-hidden="true">{initials}</span>
        ) : (
          <Icon icon={User} />
        )}
      </button>

      {open && (
        <div
          className="profile-dropdown"
          id="employerProfileDropdown"
          role="menu"
          aria-label="Account"
        >
          {email && <div className="profile-dropdown-id">{email}</div>}

          {MENU_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              role="menuitem"
              className="profile-dropdown-link"
              onClick={close}
            >
              <Icon icon={faIcon(link.icon)} />
              {link.label}
            </Link>
          ))}

          <div className="profile-dropdown-auth">
            <AuthButton onNavigate={close} />
          </div>
        </div>
      )}
    </div>
  );
}
