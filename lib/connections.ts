// Client-safe module: types only. Supabase reads/writes live in
// `lib/connections.server.ts` so client components can import the types
// without dragging in `next/headers`.

// Mirrors the `field` check constraint on public.connections and the
// engine's FIELD_HUB_ANGLES keys.
export type ConnectionField =
  | "construction"
  | "software"
  | "engineering"
  | "science"
  | "design"
  | "business"
  | "finance"
  | "marketing"
  | "other";

export const CONNECTION_FIELDS: readonly ConnectionField[] = [
  "construction",
  "software",
  "engineering",
  "science",
  "design",
  "business",
  "finance",
  "marketing",
  "other",
] as const;

export interface Connection {
  id: string;
  userId: string;
  name: string;
  role: string;
  field: ConnectionField;
  school: string;
  createdAt: string;
}

// What the client submits when adding a connection. Server fills in
// id, user_id, created_at.
export interface NewConnectionInput {
  name: string;
  role: string;
  field: ConnectionField;
  school: string;
}

export function isConnectionField(value: unknown): value is ConnectionField {
  return (
    typeof value === "string" &&
    (CONNECTION_FIELDS as readonly string[]).includes(value)
  );
}
