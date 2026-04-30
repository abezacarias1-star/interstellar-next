import TopNav from "@/components/nav/TopNav";

// Loading skeleton for the Resources / Mission Control page. Mirrors the
// final layout (page-hero, command-deck row, nebula-card grid) so the page
// doesn't reflow when the real content streams in.

const shimmer = "animate-pulse rounded bg-white/10";

export default function ResourcesLoading() {
  return (
    <>
      <canvas id="starfield" />
      <div className="page-shell">
        <TopNav />
        <main
          className="page-content"
          aria-busy="true"
          aria-live="polite"
        >
          {/* page-hero: heading + subheading */}
          <section className="page-hero" aria-hidden="true">
            <div className={`${shimmer} mb-3 h-9 w-[min(20rem,60vw)]`} />
            <div className={`${shimmer} mb-2 h-4 w-[min(38rem,90vw)]`} />
            <div className={`${shimmer} h-4 w-[min(30rem,80vw)]`} />
          </section>

          {/* command-deck: Mission Control + CommArray side by side */}
          <div
            className="command-deck mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]"
            aria-hidden="true"
          >
            <div
              className={`
                ${shimmer} h-[280px] w-full
                rounded-2xl border border-white/10 bg-white/[0.04]
              `}
            />
            <div
              className={`
                ${shimmer} h-[280px] w-full
                rounded-2xl border border-white/10 bg-white/[0.04]
              `}
            />
          </div>

          {/* nebula-card grid: 6 placeholder cards in the same layout the
              real grid uses (responsive minmax columns). */}
          <div
            className="
              mt-8 grid gap-4
              [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]
            "
            aria-hidden="true"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="
                  flex h-[200px] flex-col gap-3
                  rounded-2xl border border-white/10 bg-white/[0.04]
                  p-5 backdrop-blur
                "
              >
                <div className={`${shimmer} h-10 w-10 rounded-full`} />
                <div className={`${shimmer} h-5 w-3/4`} />
                <div className={`${shimmer} h-3 w-full`} />
                <div className={`${shimmer} h-3 w-5/6`} />
                <div className={`${shimmer} mt-auto h-6 w-20 rounded-full`} />
              </div>
            ))}
          </div>

          <span className="sr-only">Loading the resource nebula…</span>
        </main>
      </div>
    </>
  );
}
