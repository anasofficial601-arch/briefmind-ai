import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createClient } from "@/lib/supabase/server";
import { normalizeWorkspaceRow } from "@/types/database";

const MAX_WORKSPACE_NAME_LENGTH = 50;

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/workspaces/[id]">
) {
  const startedAt = performance.now();

  try {
    const { id } = await ctx.params;
    if (!id) {
      return NextResponse.json(
        { error: "Workspace ID is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("workspaces.renamed", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("workspaces.renamed", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("workspaces.renamed", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const rawName = (rawBody as Record<string, unknown>).name;
    const name = typeof rawName === "string" ? rawName.trim() : "";

    if (!name) {
      metric("workspaces.renamed", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Workspace name must be a non-empty string." },
        { status: 400 }
      );
    }

    if (name.length > MAX_WORKSPACE_NAME_LENGTH) {
      metric("workspaces.renamed", 1, { outcome: "validation_error" });
      return NextResponse.json(
        {
          error: `Workspace name must be ${MAX_WORKSPACE_NAME_LENGTH} characters or fewer.`,
        },
        { status: 400 }
      );
    }

    const { data: updatedRow, error: updateError } = await supabase
      .from("workspaces")
      .update({
        name,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();

    if (updateError) {
      metric("workspaces.renamed", 1, { outcome: "error" });
      return NextResponse.json(
        { error: updateError.message },
        { status: 500 }
      );
    }

    if (!updatedRow) {
      metric("workspaces.renamed", 1, { outcome: "not_found" });
      return NextResponse.json(
        { error: "Workspace not found." },
        { status: 404 }
      );
    }

    const workspace = normalizeWorkspaceRow(
      updatedRow as Record<string, unknown>
    );

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("active_workspace_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileRow?.active_workspace_id === workspace.id) {
      await supabase
        .from("profiles")
        .update({ workspace_name: workspace.name })
        .eq("id", user.id);
    }

    revalidatePath("/dashboard", "layout");
    metric("workspaces.renamed", 1, { outcome: "success" });

    return NextResponse.json({ workspace });
  } catch (err) {
    metric("workspaces.renamed", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to rename workspace.",
      },
      { status: 500 }
    );
  } finally {
    metric("workspaces.rename.duration_ms", performance.now() - startedAt);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/workspaces/[id]">
) {
  const startedAt = performance.now();

  try {
    const { id } = await ctx.params;
    if (!id) {
      return NextResponse.json(
        { error: "Workspace ID is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("workspaces.deleted", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: allRows, error: listError } = await supabase
      .from("workspaces")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (listError) {
      metric("workspaces.deleted", 1, { outcome: "error" });
      return NextResponse.json({ error: listError.message }, { status: 500 });
    }

    const workspaces = Array.isArray(allRows)
      ? allRows.map((row) =>
          normalizeWorkspaceRow(row as Record<string, unknown>)
        )
      : [];

    const target = workspaces.find((w) => w.id === id);
    if (!target) {
      metric("workspaces.deleted", 1, { outcome: "not_found" });
      return NextResponse.json(
        { error: "Workspace not found." },
        { status: 404 }
      );
    }

    if (workspaces.length <= 1) {
      metric("workspaces.deleted", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Cannot delete your last remaining workspace." },
        { status: 400 }
      );
    }

    const { error: deleteError } = await supabase
      .from("workspaces")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (deleteError) {
      metric("workspaces.deleted", 1, { outcome: "error" });
      return NextResponse.json(
        { error: deleteError.message },
        { status: 500 }
      );
    }

    const remaining = workspaces.filter((w) => w.id !== id);
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("active_workspace_id")
      .eq("id", user.id)
      .maybeSingle();

    let nextActiveWorkspace = remaining.find(
      (w) => w.id === profileRow?.active_workspace_id
    );

    if (!nextActiveWorkspace && remaining[0]) {
      nextActiveWorkspace = remaining[0];
      await supabase
        .from("profiles")
        .update({
          active_workspace_id: nextActiveWorkspace.id,
          workspace_name: nextActiveWorkspace.name,
        })
        .eq("id", user.id);
    }

    revalidatePath("/dashboard", "layout");
    metric("workspaces.deleted", 1, { outcome: "success" });

    return NextResponse.json({
      deletedId: id,
      activeWorkspace: nextActiveWorkspace ?? null,
    });
  } catch (err) {
    metric("workspaces.deleted", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to delete workspace.",
      },
      { status: 500 }
    );
  } finally {
    metric("workspaces.delete.duration_ms", performance.now() - startedAt);
  }
}
