// Quiet starfield backdrop for the "refined cosmic dark" design.
//
// Mounted once in the root layout (components/ui/Starfield.tsx) and persists
// across route changes. Design constraints that keep it cheap:
//   * ~90–220 stars depending on viewport, positions stored as fractions so a
//     resize is a pure rescale (no regeneration).
//   * Star glows are baked into three pre-rendered sprites; the frame loop is
//     clearRect + drawImage only — no shadowBlur, no gradients per frame.
//   * Only a small subset of stars twinkles, and the loop is throttled to
//     ~30fps. The page background color comes from CSS (--color-bg), so the
//     canvas stays transparent.
//   * RAF is cancelled while the tab is hidden; prefers-reduced-motion gets a
//     single static frame instead of an animation.

const MAX_DPR = 2;
const FRAME_INTERVAL_MS = 1000 / 30;
const TWINKLE_TARGET = 40;

// Slow, continuous drift so the field feels alive. Speeds are in CSS px/sec
// and scale with sprite size (bigger star = "closer" = faster) for a subtle
// parallax feel. At ≤14px/s the 30fps loop stays perfectly smooth and the
// per-frame cost is two additions per star — negligible.
const DRIFT_MIN_PX_S = 3;
const DRIFT_MAX_PX_S = 14;
const DRIFT_ANGLE = -0.35; // radians: a lazy up-and-to-the-right pan
const MAX_FRAME_DT_S = 0.1; // clamp dt after tab-resume so stars never jump

export function initStarfield() {
  const canvas = document.getElementById("starfield");
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Pre-rendered star sprites: core + soft halo baked in once.
  const sprites = [1, 1.6, 2.4].map((radius) => makeStarSprite(radius * dpr));

  let stars = [];
  let rafId = 0;
  let running = false;
  let lastFrameAt = 0;
  let resizeTimer = 0;

  function makeStarSprite(radius) {
    const halo = radius * 4;
    const size = Math.ceil(halo * 2);
    const sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const sctx = sprite.getContext("2d");
    const glow = sctx.createRadialGradient(halo, halo, 0, halo, halo, halo);
    glow.addColorStop(0, "rgba(232, 240, 255, 1)");
    glow.addColorStop(0.3, "rgba(190, 212, 255, 0.45)");
    glow.addColorStop(1, "rgba(160, 190, 255, 0)");
    sctx.fillStyle = glow;
    sctx.fillRect(0, 0, size, size);
    return sprite;
  }

  function starCount() {
    if (window.innerWidth < 640) return 90;
    const area = window.innerWidth * window.innerHeight;
    return Math.min(220, Math.max(120, Math.round(area / 12000)));
  }

  function createStars() {
    const count = starCount();
    const twinkleEvery = Math.max(1, Math.round(count / TWINKLE_TARGET));
    stars = Array.from({ length: count }, (_, i) => {
      const spriteIndex = Math.floor(Math.random() * sprites.length);
      // Depth-scaled drift: sprite 0 (small/far) crawls, sprite 2 (big/near)
      // moves at full speed, each with a little individual variation.
      const depth = spriteIndex / (sprites.length - 1);
      const speed =
        (DRIFT_MIN_PX_S + (DRIFT_MAX_PX_S - DRIFT_MIN_PX_S) * depth) *
        (0.75 + Math.random() * 0.5);
      const angle = DRIFT_ANGLE + (Math.random() - 0.5) * 0.4;
      return {
        x: Math.random(),
        y: Math.random(),
        sprite: sprites[spriteIndex],
        alpha: 0.2 + Math.random() * 0.5,
        // Every star breathes a little; the twinkle subset pulses deeper.
        twinkleAmp: i % twinkleEvery === 0 ? 0.35 : 0.15,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.5 + Math.random() * 0.9,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      };
    });
  }

  function fitCanvas() {
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }

  function drawFrame(timeMs) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const t = timeMs / 1000;
    for (const star of stars) {
      const amp = star.twinkleAmp;
      const alpha =
        star.alpha *
        (1 - amp + amp * Math.sin(star.phase + t * star.twinkleSpeed));
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        star.sprite,
        star.x * canvas.width - star.sprite.width / 2,
        star.y * canvas.height - star.sprite.height / 2,
      );
    }
    ctx.globalAlpha = 1;
  }

  function updatePositions(dtSeconds) {
    // Velocities are CSS px/sec; positions are viewport fractions, so divide
    // by the CSS size. Wrap with a small margin so halos never pop at edges.
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    for (const star of stars) {
      star.x += (star.vx * dtSeconds) / w;
      star.y += (star.vy * dtSeconds) / h;
      if (star.x < -0.03) star.x += 1.06;
      else if (star.x > 1.03) star.x -= 1.06;
      if (star.y < -0.03) star.y += 1.06;
      else if (star.y > 1.03) star.y -= 1.06;
    }
  }

  function loop(timeMs) {
    rafId = requestAnimationFrame(loop);
    if (timeMs - lastFrameAt < FRAME_INTERVAL_MS) return;
    const dt = Math.min((timeMs - lastFrameAt) / 1000, MAX_FRAME_DT_S);
    lastFrameAt = timeMs;
    updatePositions(dt);
    drawFrame(timeMs);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function applyMotionState() {
    if (reducedMotion.matches) {
      stop();
      drawFrame(0);
      return;
    }
    if (document.hidden) {
      stop();
      return;
    }
    if (!running) {
      running = true;
      rafId = requestAnimationFrame(loop);
    }
  }

  function onVisibilityChange() {
    applyMotionState();
  }

  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      fitCanvas();
      // Positions are fractions of the canvas, so no regeneration is needed —
      // just repaint at the new size.
      drawFrame(lastFrameAt);
    }, 200);
  }

  fitCanvas();
  createStars();
  drawFrame(0);
  applyMotionState();

  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("resize", onResize);
  reducedMotion.addEventListener("change", applyMotionState);

  return () => {
    stop();
    window.clearTimeout(resizeTimer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("resize", onResize);
    reducedMotion.removeEventListener("change", applyMotionState);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}
