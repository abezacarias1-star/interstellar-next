"use client";

import ErrorPanel from "@/components/ui/ErrorPanel";

// Route-level error boundary for OrbitUnity. The (app) layout already renders
// TopNav, so we only need the page-shell wrapper here.
export default function OrbitunityError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="page-shell">
      <main className="page-content flex min-h-[70vh] items-center justify-center px-4">
        <ErrorPanel
          logTag="orbitunity"
          title="Lost Contact with the Constellation"
          description={
            <>
              We couldn&rsquo;t pull your network down from orbit. Your saved
              connections are safe — this is a render-side hiccup. Try
              relaunching the map.
            </>
          }
          error={error}
          reset={reset}
        />
      </main>
    </div>
  );
}
