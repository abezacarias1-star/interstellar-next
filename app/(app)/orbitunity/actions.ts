"use server";

import { revalidatePath } from "next/cache";

import {
  isConnectionField,
  type Connection,
  type NewConnectionInput,
} from "@/lib/connections";
import { createConnection } from "@/lib/connections.server";
import { errorResult, type ErrorCode } from "@/lib/errors";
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

  revalidatePath("/orbitunity");
  return { ok: true, connection };
}
