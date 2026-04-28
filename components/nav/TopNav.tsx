"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";

import { signOut } from "@/app/(auth)/actions";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/explore", label: "Explore" },
  { href: "/resume", label: "Resume" },
  { href: "/profile", label: "Profile" },
  { href: "/orbitunity", label: "OrbitUnity" },
  { href: "/resources", label: "Resources" },
];

export default function TopNav() {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    if (isPending) return;
    startTransition(async () => {
      await signOut();
    });
  };

  return (
    <nav className="top-nav">
      <Link href="/" className="brand-logo">
        Intern<span>Stellar</span>
      </Link>

      <div className="nav-links">
        {NAV_LINKS.map((link) => {
          const isActive =
            link.href === "/"
              ? pathname === "/"
              : pathname === link.href || pathname.startsWith(`${link.href}/`);

          return (
            <Link
              key={link.href}
              href={link.href}
              className={isActive ? "active" : undefined}
            >
              {link.label}
            </Link>
          );
        })}
      </div>

      <button
        type="button"
        id="logoutBtn"
        className="logout-btn"
        onClick={handleLogout}
        disabled={isPending}
      >
        Log Out
      </button>
    </nav>
  );
}
