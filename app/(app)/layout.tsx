import { redirect } from "next/navigation";

import TopNav from "@/components/nav/TopNav";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/signin");
  }

  return (
    <>
      <TopNav />
      {children}
    </>
  );
}
