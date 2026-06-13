import type { Metadata } from "next";
import { redirect } from "next/navigation";

import CompanyOnboardingForm from "@/components/employer/CompanyOnboardingForm";
import { hasCompanyMembership } from "@/lib/company.server";

export const metadata: Metadata = {
  title: "Set Up Your Company — InternStellar Employers",
  description: "Create your company profile to start scouting talent.",
};

// First-run onboarding for employer accounts (Level 3). Sits outside the
// (portal) route group so the membership gate doesn't loop; the parent
// employer layout still enforces account_type = 'employer'. Reverse gate:
// employers who already belong to a company have nothing to do here.
export default async function EmployerOnboardingPage() {
  if (await hasCompanyMembership()) {
    redirect("/employer/dashboard");
  }

  return (
    <main className="page-content">
      <section className="page-hero fade-in-up">
        <h1>Welcome Aboard</h1>
        <p>
          One small step before you scan the talent constellation — set up
          your company so candidates know who&rsquo;s scouting them.
        </p>
      </section>

      <section
        className="content-panel company-wizard fade-in-up"
        style={{ animationDelay: "0.18s" }}
        aria-label="Create your company"
      >
        <CompanyOnboardingForm />
      </section>
    </main>
  );
}
