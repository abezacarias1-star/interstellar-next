"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import AuthButton from "@/components/nav/AuthButton";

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
  // Mobile hamburger dropdown. `nav-active` on .top-nav reveals the links
  // under 820px; on desktop the class is inert (rules live in a media query).
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className={`top-nav${menuOpen ? " nav-active" : ""}`}>
      <Link href="/" className="brand-logo" onClick={closeMenu}>
        Intern<span>Stellar</span>
      </Link>

      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label="Toggle menu"
        aria-expanded={menuOpen}
        aria-controls="primaryNavLinks"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? (
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>

      <div className="nav-links" id="primaryNavLinks">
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
              onClick={closeMenu}
            >
              {link.label}
            </Link>
          );
        })}
      </div>

      <AuthButton onNavigate={closeMenu} />
    </nav>
  );
}
