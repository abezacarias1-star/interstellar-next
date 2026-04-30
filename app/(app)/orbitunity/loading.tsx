// Loading skeleton for OrbitUnity. Mirrors the shape of the landing pad
// (eyebrow → heading → constellation demo → Enter Orbit button) so when
// the real content streams in, nothing visibly shifts.

const shimmer = "animate-pulse rounded bg-white/10";

export default function OrbitunityLoading() {
  return (
    <div className="page-shell">
      <main
        className="page-content orbit-page-content"
        aria-busy="true"
        aria-live="polite"
      >
        <section className="orbit-landing-pad" aria-hidden="true">
          <div className="landing-content">
            <div className={`${shimmer} mx-auto mb-4 h-3 w-28`} />
            <div className={`${shimmer} mx-auto mb-3 h-9 w-[min(28rem,80vw)]`} />
            <div className={`${shimmer} mx-auto mb-2 h-4 w-[min(34rem,90vw)]`} />
            <div className={`${shimmer} mx-auto mb-8 h-4 w-[min(28rem,80vw)]`} />

            <div
              className="
                landing-demo mx-auto mb-8
                flex h-[280px] w-full max-w-[400px]
                items-center justify-center
              "
            >
              <svg
                className="landing-constellation opacity-30"
                viewBox="0 0 400 280"
              >
                <circle cx="200" cy="140" r="6" className="fill-white/20" />
                <circle cx="90" cy="80" r="3.5" className="fill-white/15" />
                <circle cx="200" cy="50" r="3.5" className="fill-white/15" />
                <circle cx="310" cy="80" r="3.5" className="fill-white/15" />
                <circle cx="340" cy="180" r="3.5" className="fill-white/15" />
                <circle cx="60" cy="180" r="3.5" className="fill-white/15" />
                <circle cx="140" cy="230" r="3" className="fill-white/15" />
                <circle cx="260" cy="230" r="3" className="fill-white/15" />
              </svg>
            </div>

            <div className={`${shimmer} mx-auto h-12 w-44`} />
          </div>
        </section>

        <span className="sr-only">Loading your constellation…</span>
      </main>
    </div>
  );
}
