"use server";

import {
  isConnectionField,
  type Connection,
  type NewConnectionInput,
} from "@/lib/connections";
import { createConnection } from "@/lib/connections.server";
import { errorResult, type ErrorCode } from "@/lib/errors";
import { sanitizeOrbitLayoutSnapshot } from "@/lib/orbit-layout";
import { saveOrbitLayout } from "@/lib/orbit-layout.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type AddConnectionResult =
  | { ok: true; connection: Connection }
  | { error: string; code: ErrorCode };

function trim(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  if (!t) return null;
  return t.length > max ? t.slice(0, max) : t;
}

export async function addConnectionAction(
  input: NewConnectionInput,
): Promise<AddConnectionResult> {
  const name = trim(input.name, 120);
  if (!name) return errorResult(null, "validation", "Name is required.");

  const role = trim(input.role, 120);
  if (!role) return errorResult(null, "validation", "Role is required.");

  if (!isConnectionField(input.field)) {
    return errorResult(null, "validation", "Invalid field.");
  }

  // School is optional — the legacy form defaults it to a CO Boulder option,
  // but we'd rather store empty than a fake default the user didn't pick.
  const school = trim(input.school, 200) ?? "";

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  let connection: Connection;
  try {
    connection = await createConnection(user.id, {
      name,
      role,
      field: input.field,
      school,
    });
  } catch (err) {
    return errorResult(err, "persist_failed");
  }

  // No revalidatePath: the page is force-dynamic (fresh reads on every
  // request) and the canvas engine owns the node list while mounted.
  // Revalidating here re-rendered the page mid-session, which re-initialized
  // the engine from a layout snapshot that predates the debounced save —
  // teleporting the just-added star and reverting recent camera gestures.
  return { ok: true, connection };
}

export type SaveOrbitLayoutResult =
  | { ok: true }
  | { error: string; code: ErrorCode };

// Persists the canvas presentation state (node positions, camera, view
// mode) to orbit_layout. Fires debounced from the engine on every camera
// settle, so no revalidatePath — the page is force-dynamic and re-reads
// the row on the next visit anyway.
export async function saveOrbitLayoutAction(
  snapshot: unknown,
): Promise<SaveOrbitLayoutResult> {
  const clean = sanitizeOrbitLayoutSnapshot(snapshot);
  if (!clean) {
    return errorResult(null, "validation", "Invalid layout snapshot.");
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  try {
    await saveOrbitLayout(user.id, clean);
  } catch (err) {
    return errorResult(err, "persist_failed");
  }

  return { ok: true };
}
