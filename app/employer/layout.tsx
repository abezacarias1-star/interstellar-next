import { redirect } from "next/navigation";

import EmployerStarfield from "@/components/employer/EmployerStarfield";
import EmployerTopNav from "@/components/employer/EmployerTopNav";
import { getSessionAccountType } from "@/lib/account.server";

// Shell for every /employer/* route: the same nebula backdrop and capsule
// nav chrome as the student side, but rendering EmployerTopNav so employers
// never see student navigation.
//
// RBAC gate (Path A): only account_type = 'employer' sessions may enter.
// Signed-out visitors go to /signin; signed-in students go back to their
// profile. RLS (migration 0010) enforces the same rule at the database, so
// this redirect is UX — the data is protected even if the gate is bypassed.
export default async function EmployerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const accountType = await getSessionAccountType();
  if (accountType === null) {
    redirect("/signin");
  }
  if (accountType !== "employer") {
    redirect("/profile");
  }

  return (
    <>
      <EmployerStarfield />
      <div className="page-shell">
        <EmployerTopNav />
        {children}
      </div>
    </>
  );
}
