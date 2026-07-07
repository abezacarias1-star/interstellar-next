import type { Metadata } from "next";

import CompanyProfileForm from "@/components/employer/CompanyProfileForm";
import { fetchMyCompany } from "@/lib/company.server";
import { TriangleAlert } from "lucide-react";
import Icon from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Company Profile — InternStellar Employers",
  description: "Manage how your company appears to candidates on InternStellar.",
};

// The company record is per-employer (RLS-scoped via membership to the session
// cookie), so this page must render fresh per request — never statically
// cached and shared across employers. Declared explicitly like every other
// authenticated page in the app.
export const dynamic = "force-dynamic";

// Level 6 — the editable company profile. Reachable only inside the (portal)
// group, so the parent layouts already guarantee an employer account with a
// company membership; fetchMyCompany returning null therefore means a
// transient read glitch, which we surface softly rather than crashing.
export default async function EmployerCompanyPage() {
  const company = await fetchMyCompany();

  return (
    <main className="page-content">
      <section className="page-hero fade-in-up">
        <h1>Company Profile</h1>
        <p>
          This is how your company shows up to candidates across the
          constellation — keep it sharp so the right talent locks on.
        </p>
      </section>

      <section
        className="content-panel company-wizard fade-in-up"
        style={{ animationDelay: "0.18s" }}
        aria-label="Company profile"
      >
        {company ? (
          <CompanyProfileForm company={company} />
        ) : (
          <div className="nebula-empty" role="status">
            <Icon icon={TriangleAlert} />
            <h3>We couldn&rsquo;t load your company</h3>
            <p>
              Your company profile didn&rsquo;t come through this time. Refresh
              the page to try again.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
