// Client-safe module: types + snapshot sanitizer only. Supabase reads/writes
// live in `lib/orbit-layout.server.ts` so client components can import these
// types without dragging in `next/headers`.
//
// The snapshot is presentation state for the OrbitUnity canvas — node
// positions, camera, view mode — stored as one jsonb blob per user in
// `public.orbit_layout`. Connections themselves are normalized rows in
// `public.connections`; edges are never stored because they're fully
// derived from nodes (see rebuildHubsAndEdges in lib/orbitunity.js).

export const ORBIT_VIEW_MODES = [
  "constellation",
  "stars-only",
  "dense",
] as const;

export type OrbitViewMode = (typeof ORBIT_VIEW_MODES)[number];

export interface OrbitNodePosition {
  x: number;
  y: number;
}

// Camera is stored as the world-space point at the viewport center plus the
// zoom scale — not raw pixel offsets — so the restore survives viewport
// resizes between sessions.
export interface OrbitCamera {
  scale: number;
  centerX: number;
  centerY: number;
}

export interface OrbitLayoutSnapshot {
  version: 1;
  camera: OrbitCamera | null;
  viewMode: OrbitViewMode;
  /** Keyed by node id: connection uuid for students, `c{i}` for companies. */
  positions: Record<string, OrbitNodePosition>;
}

// The canvas advertises "built for 500+ orbits"; 2000 leaves headroom while
// still bounding how much jsonb a hostile client can park in the row.
const MAX_POSITIONS = 2000;
const MAX_KEY_LENGTH = 80; // connection uuids are 36 chars
const MAX_COORD = 100_000;
// Wider than the engine's zoom clamp (0.12–3.2) so the engine stays the
// single source of truth for usable zoom; this only rejects nonsense.
const MIN_SCALE = 0.05;
const MAX_SCALE = 10;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(Math.max(value, lo), hi);
}

function isOrbitViewMode(value: unknown): value is OrbitViewMode {
  return (
    typeof value === "string" &&
    (ORBIT_VIEW_MODES as readonly string[]).includes(value)
  );
}

/**
 * Validate and clamp an untrusted snapshot (jsonb from the DB, or a server
 * action payload from the client). Returns null when the value isn't an
 * object at all; otherwise salvages whatever parts are well-formed so a
 * partially-corrupt snapshot degrades to defaults instead of erroring.
 */
export function sanitizeOrbitLayoutSnapshot(
  value: unknown,
): OrbitLayoutSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;

  const viewMode: OrbitViewMode = isOrbitViewMode(raw.viewMode)
    ? raw.viewMode
    : "constellation";

  let camera: OrbitCamera | null = null;
  const rawCamera = raw.camera;
  if (rawCamera && typeof rawCamera === "object" && !Array.isArray(rawCamera)) {
    const { scale, centerX, centerY } = rawCamera as Record<string, unknown>;
    if (
      isFiniteNumber(scale) &&
      isFiniteNumber(centerX) &&
      isFiniteNumber(centerY)
    ) {
      camera = {
        scale: clamp(scale, MIN_SCALE, MAX_SCALE),
        centerX: clamp(centerX, -MAX_COORD, MAX_COORD),
        centerY: clamp(centerY, -MAX_COORD, MAX_COORD),
      };
    }
  }

  const positions: Record<string, OrbitNodePosition> = {};
  const rawPositions = raw.positions;
  if (
    rawPositions &&
    typeof rawPositions === "object" &&
    !Array.isArray(rawPositions)
  ) {
    let kept = 0;
    for (const [key, pos] of Object.entries(
      rawPositions as Record<string, unknown>,
    )) {
      if (kept >= MAX_POSITIONS) break;
      if (!key || key.length > MAX_KEY_LENGTH) continue;
      // Never assign through prototype-altering keys on a plain object.
      if (key === "__proto__" || key === "constructor" || key === "prototype")
        continue;
      if (!pos || typeof pos !== "object" || Array.isArray(pos)) continue;
      const { x, y } = pos as Record<string, unknown>;
      if (!isFiniteNumber(x) || !isFiniteNumber(y)) continue;
      positions[key] = {
        x: clamp(x, -MAX_COORD, MAX_COORD),
        y: clamp(y, -MAX_COORD, MAX_COORD),
      };
      kept += 1;
    }
  }

  return { version: 1, camera, viewMode, positions };
}
