// Client-safe module: just the `RoadmapState` type. Supabase-backed reads/
// writes live in `lib/roadmap.server.ts` so client components can import
// the type without dragging in `next/headers`.

// Mirrors the legacy `internstellar_roadmap` localStorage key:
// `{[pathId]: [milestoneId, ...]}`.
export type RoadmapState = Record<string, string[]>;
