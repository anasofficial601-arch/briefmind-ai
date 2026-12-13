import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { normalizeWorkspaceRow } from "@/types/database";

export async function PATCH(request: Request) {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("workspaces.switched", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("workspaces.switched", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("workspaces.switched", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const workspaceId =
      typeof (rawBody as Record<string, unknown>).workspaceId === "string"
        ? ((rawBody as Record<string, unknown>).workspaceId as string).trim()
        : "";

    if (!workspaceId) {
      metric("workspaces.switched", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "workspaceId is required." },
        { status: 400 }
      );
    }

    const { data: targetRow, error: fetchError } = await supabase
      .from("workspaces")
      .select("*")
      .eq("id", workspaceId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError) {
      metric("workspaces.switched", 1, { outcome: "error" });
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!targetRow) {
      metric("workspaces.switched", 1, { outcome: "not_found" });
      return NextResponse.json(
        { error: "Workspace not found." },
        { status: 404 }
      );
    }

    const activeWorkspace = normalizeWorkspaceRow(
      targetRow as Record<string, unknown>
    );

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        active_workspace_id: activeWorkspace.id,
        workspace_name: activeWorkspace.name,
      })
      .eq("id", user.id);

    if (updateError) {
      metric("workspaces.switched", 1, { outcome: "error" });
      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      );
    }

    revalidatePath("/dashboard", "layout");
    metric("workspaces.switched", 1, { outcome: "success" });

    return NextResponse.json({ activeWorkspace });
  } catch (err) {
    metric("workspaces.switched", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to switch workspace.",
      },
      { status: 500 }
    );
  } finally {
    metric("workspaces.switch.duration_ms", performance.now() - startedAt);
  }
}
