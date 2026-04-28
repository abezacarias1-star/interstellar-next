import { getCurrentUserConnections } from "@/lib/connections.server";

import OrbitunityClient from "./OrbitunityClient";

// Reads per-user connections from Supabase — must run on every request.
export const dynamic = "force-dynamic";

export default async function OrbitunityPage() {
  const initialConnections = await getCurrentUserConnections();
  return <OrbitunityClient initialConnections={initialConnections} />;
}
