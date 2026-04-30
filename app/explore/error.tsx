"use client";

import TopNav from "@/components/nav/TopNav";
import ErrorPanel from "@/components/ui/ErrorPanel";

// Route-level error boundary for the Explore (internships) page.
// Outside the (app) layout — render starfield + TopNav chrome locally.
export default function ExploreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <canvas id="starfield" />
      <div className="page-shell">
        <TopNav />
        <main className="page-content flex min-h-[70vh] items-center justify-center px-4">
          <ErrorPanel
            logTag="explore"
            title="Lost Signal on Internships"
            description={
              <>
                We couldn&rsquo;t pull the internship feed. The catalog itself
                is fine — just a transient hiccup loading the page.
              </>
            }
            error={error}
            reset={reset}
          />
        </main>
      </div>
    </>
  );
}
