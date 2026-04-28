import { getSupabaseServerClient } from "@/lib/supabase/server";

import {
  isConnectionField,
  type Connection,
  type ConnectionField,
  type NewConnectionInput,
} from "@/lib/connections";

// ────────────────────────────────────────────────────────────────────────────
// Supabase data layer for OrbitUnity connections.
//
// One row per user-owned connection. RLS scopes everything to auth.uid(),
// so even the read query needs an authenticated session — it returns
// an empty array for anon callers.
// ────────────────────────────────────────────────────────────────────────────

type ConnectionRow = {
  id: string;
  user_id: string;
  name: string;
  role: string;
  field: string;
  school: string;
  created_at: string;
};

const COLUMNS = "id, user_id, name, role, field, school, created_at";

function rowToConnection(row: ConnectionRow): Connection {
  // Defensive narrowing on `field` — the DB has a check constraint, but the
  // generated type widens to `string`, so verify here before trusting it.
  const field: ConnectionField = isConnectionField(row.field)
    ? row.field
    : "other";
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    role: row.role,
    field,
    school: row.school,
    createdAt: row.created_at,
  };
}

export async function getConnections(userId: string): Promise<Connection[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("connections")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return ((data ?? []) as ConnectionRow[]).map(rowToConnection);
}

export async function createConnection(
  userId: string,
  input: NewConnectionInput,
): Promise<Connection> {
  const supabase = await getSupabaseServerClient();

  const insert = {
    user_id: userId,
    name: input.name,
    role: input.role,
    field: input.field,
    school: input.school,
  };

  const { data, error } = await supabase
    .from("connections")
    .insert(insert as never)
    .select(COLUMNS)
    .single();

  if (error) throw error;
  return rowToConnection(data as ConnectionRow);
}

export async function getCurrentUserConnections(): Promise<Connection[]> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  return getConnections(user.id);
}
