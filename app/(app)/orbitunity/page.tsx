import { getCurrentUserConnections } from "@/lib/connections.server";
import { getCurrentUserOrbitLayout } from "@/lib/orbit-layout.server";

import OrbitunityClient from "./OrbitunityClient";

// Reads per-user connections from Supabase — must run on every request.
export const dynamic = "force-dynamic";

export default async function OrbitunityPage() {
  const [initialConnections, initialLayout] = await Promise.all([
    getCurrentUserConnections(),
    getCurrentUserOrbitLayout(),
  ]);
  return (
    <OrbitunityClient
      initialConnections={initialConnections}
      initialLayout={initialLayout}
    />
  );
}
