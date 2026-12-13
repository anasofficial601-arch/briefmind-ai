import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { normalizePlanTier, type PlanTier, type Profile } from "@/types/database";

const VALID_PLANS = new Set<PlanTier>(["Starter", "Pro", "Agency"]);

function extractMissingProfileColumn(errorMessage: string): string | null {
  const match = errorMessage.match(
    /Could not find the '([^']+)' column of 'profiles'/i
  );
  return match?.[1] ?? null;
}

export async function PATCH(request: Request) {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("profile.updated", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("profile.updated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("profile.updated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const body = rawBody as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    if ("full_name" in body && body.full_name !== undefined) {
      if (typeof body.full_name !== "string") {
        metric("profile.updated", 1, { outcome: "validation_error" });
        return NextResponse.json(
          { error: "Full name must be a string." },
          { status: 400 }
        );
      }
      updates.full_name = body.full_name.trim();
    }

    if ("workspace_name" in body && body.workspace_name !== undefined) {
      if (
        typeof body.workspace_name !== "string" ||
        body.workspace_name.trim().length === 0
      ) {
        metric("profile.updated", 1, { outcome: "validation_error" });
        return NextResponse.json(
          { error: "Workspace name must be a non-empty string." },
          { status: 400 }
        );
      }
      updates.workspace_name = body.workspace_name.trim();
    }

    if ("plan" in body && body.plan !== undefined) {
      if (
        typeof body.plan !== "string" ||
        !VALID_PLANS.has(body.plan as PlanTier)
      ) {
        metric("profile.updated", 1, { outcome: "validation_error" });
        return NextResponse.json(
          {
            error:
              'Invalid plan. Allowed values are "Starter", "Pro", or "Agency".',
          },
          { status: 400 }
        );
      }
      updates.plan = body.plan;
    }

    if (Object.keys(updates).length === 0) {
      metric("profile.updated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "No valid profile fields provided to update." },
        { status: 400 }
      );
    }

    const existingUpdate = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("*")
      .maybeSingle();

    let savedRow = existingUpdate.data as Record<string, unknown> | null;
    let dbError = existingUpdate.error;

    // If no profile row exists yet for this user, create it cleanly via upsert.
    if (!dbError && !savedRow) {
      let upsertPayload: Record<string, unknown> = {
        id: user.id,
        email: user.email ?? null,
        full_name:
          (typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : null) ?? null,
        workspace_name:
          (typeof user.user_metadata?.workspace_name === "string"
            ? user.user_metadata.workspace_name
            : null) ?? "Personal Workspace",
        plan: "Starter",
        ...updates,
      };

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const upsertResult = await supabase
          .from("profiles")
          .upsert(upsertPayload, { onConflict: "id" })
          .select("*")
          .single();

        if (!upsertResult.error) {
          savedRow = upsertResult.data as Record<string, unknown>;
          dbError = null;
          break;
        }

        const missingColumn =
          upsertResult.error.code === "PGRST204"
            ? extractMissingProfileColumn(upsertResult.error.message)
            : null;

        if (!missingColumn || !(missingColumn in upsertPayload)) {
          dbError = upsertResult.error;
          break;
        }

        const nextPayload = { ...upsertPayload };
        delete nextPayload[missingColumn];
        upsertPayload = nextPayload;
      }
    }

    if (dbError || !savedRow) {
      metric("profile.updated", 1, { outcome: "error" });
      return NextResponse.json(
        { error: dbError?.message ?? "Failed to update profile." },
        { status: 500 }
      );
    }

    if (
      "workspace_name" in updates &&
      typeof updates.workspace_name === "string" &&
      typeof savedRow.active_workspace_id === "string"
    ) {
      await supabase
        .from("workspaces")
        .update({
          name: updates.workspace_name,
          updated_at: new Date().toISOString(),
        })
        .eq("id", savedRow.active_workspace_id)
        .eq("user_id", user.id);
    }

    const normalizedProfile: Profile = {
      id: user.id,
      email:
        (typeof savedRow.email === "string" ? savedRow.email : null) ??
        user.email ??
        null,
      full_name:
        typeof savedRow.full_name === "string" ? savedRow.full_name : null,
      workspace_name:
        typeof savedRow.workspace_name === "string"
          ? savedRow.workspace_name
          : "Personal Workspace",
      active_workspace_id:
        typeof savedRow.active_workspace_id === "string"
          ? savedRow.active_workspace_id
          : null,
      plan: normalizePlanTier(savedRow.plan),
    };

    revalidatePath("/dashboard", "layout");
    metric("profile.updated", 1, { outcome: "success" });

    return NextResponse.json({ profile: normalizedProfile });
  } catch (err) {
    metric("profile.updated", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update profile.",
      },
      { status: 500 }
    );
  } finally {
    metric("profile.update.duration_ms", performance.now() - startedAt);
  }
}
