"use client";

import TopNav from "@/components/nav/TopNav";
import ErrorPanel from "@/components/ui/ErrorPanel";

// Route-level error boundary for the Resources / Mission Control page.
// This route lives outside the (app) layout, so we render the starfield
// canvas + TopNav chrome here to keep the page visually grounded.
export default function ResourcesError({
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
            logTag="resources"
            title="The Nebula Is Cloudy"
            description={
              <>
                We hit a snag loading the resource catalog and Mission Control
                roadmap. Your roadmap progress is saved — give it another try.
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
