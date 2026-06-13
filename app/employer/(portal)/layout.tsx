import { redirect } from "next/navigation";

import { hasCompanyMembership } from "@/lib/company.server";

// Company-membership gate (Level 3). Every route in the (portal) group —
// dashboard, pipeline, and whatever ships next — requires the employer to
// belong to a company; first-time employers are routed to onboarding.
//
// This lives in a route group (URLs are unchanged) because server layouts
// can't see the pathname: putting the check in app/employer/layout.tsx would
// also gate /employer/onboarding and loop the redirect. Onboarding sits
// outside the group, under the parent layout's RBAC gate only, and applies
// the reverse check itself (members are bounced back to the dashboard).
export default async function EmployerPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await hasCompanyMembership())) {
    redirect("/employer/onboarding");
  }

  return <>{children}</>;
}
