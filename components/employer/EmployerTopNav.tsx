"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import EmployerProfileMenu from "@/components/employer/EmployerProfileMenu";

// Employer-side navigation. Reuses the floating capsule-nav classes from
// globals.css (same glass shell, hamburger behavior, and active-pill styling
// as the student TopNav) but with employer destinations only — the employer
// portal is a walled garden, so there is deliberately no link back to the
// student site. More entries (Postings, Company) arrive with their routes in
// later phases.
const EMPLOYER_NAV_LINKS = [
  { href: "/employer/dashboard", label: "Talent Radar" },
  { href: "/employer/pipeline", label: "Pipeline" },
];

export default function EmployerTopNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className={`top-nav${menuOpen ? " nav-active" : ""}`}>
      <Link
        href="/employer/dashboard"
        className="brand-logo"
        onClick={closeMenu}
      >
        Intern<span>Stellar</span>
        <span className="ml-2 align-middle font-sans text-[0.6875rem] font-medium text-[var(--color-text-muted)]">
          Employers
        </span>
      </Link>

      <button
        type="button"
        className="mobile-menu-toggle"
        aria-label="Toggle menu"
        aria-expanded={menuOpen}
        aria-controls="employerNavLinks"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? (
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>

      <div className="nav-links" id="employerNavLinks">
        {EMPLOYER_NAV_LINKS.map((link) => {
          const isActive =
            pathname === link.href || pathname.startsWith(`${link.href}/`);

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

      <EmployerProfileMenu />
    </nav>
  );
}
