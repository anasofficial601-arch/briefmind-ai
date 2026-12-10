import type { SupabaseClient } from "@supabase/supabase-js";

const COLUMN_ALIASES: Record<string, string | null> = {
  summary: "executive_summary",
  executive_summary: "summary",
  estimated_timeline: "timeline",
  timeline: "estimated_timeline",
  client_name: "client",
  client: "client_name",
  tone: null,
  goal: null,
};

function extractMissingColumn(errorMessage: string): string | null {
  const match = errorMessage.match(
    /Could not find the '([^']+)' column of 'briefs'/i
  );
  return match?.[1] ?? null;
}

function adaptPayloadForMissingColumn(
  payload: Record<string, unknown>,
  missingColumn: string
): Record<string, unknown> | null {
  if (!(missingColumn in payload)) {
    return null;
  }

  const next = { ...payload };
  const value = next[missingColumn];
  delete next[missingColumn];

  const alias = COLUMN_ALIASES[missingColumn];
  if (alias && !(alias in next)) {
    next[alias] = value;
  }

  return next;
}

export async function insertBriefWithSchemaFallback(
  supabase: SupabaseClient,
  initialPayload: Record<string, unknown>
) {
  let payload = { ...initialPayload };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const result = await supabase
      .from("briefs")
      .insert(payload)
      .select("*")
      .single();

    if (!result.error) {
      return result;
    }

    const missingColumn =
      result.error.code === "PGRST204"
        ? extractMissingColumn(result.error.message)
        : null;

    if (!missingColumn) {
      return result;
    }

    const adapted = adaptPayloadForMissingColumn(payload, missingColumn);
    if (!adapted) {
      return result;
    }
    payload = adapted;
  }

  return supabase.from("briefs").insert(payload).select("*").single();
}

export async function updateBriefWithSchemaFallback(
  supabase: SupabaseClient,
  briefId: string,
  userId: string,
  initialUpdates: Record<string, unknown>
) {
  let updates = { ...initialUpdates };

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const result = await supabase
      .from("briefs")
      .update(updates)
      .eq("id", briefId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (!result.error) {
      return result;
    }

    const missingColumn =
      result.error.code === "PGRST204"
        ? extractMissingColumn(result.error.message)
        : null;

    if (!missingColumn) {
      return result;
    }

    const adapted = adaptPayloadForMissingColumn(updates, missingColumn);
    if (!adapted || Object.keys(adapted).length === 0) {
      return result;
    }
    updates = adapted;
  }

  return supabase
    .from("briefs")
    .update(updates)
    .eq("id", briefId)
    .eq("user_id", userId)
    .select("*")
    .single();
}
