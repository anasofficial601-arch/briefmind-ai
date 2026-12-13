import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { resolveUserWorkspaces } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { normalizeWorkspaceRow } from "@/types/database";

const MAX_WORKSPACE_NAME_LENGTH = 50;

export async function GET() {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("workspaces.listed", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("active_workspace_id, workspace_name")
      .eq("id", user.id)
      .maybeSingle();

    const preferredId =
      typeof profileRow?.active_workspace_id === "string"
        ? profileRow.active_workspace_id
        : null;
    const fallbackName =
      typeof profileRow?.workspace_name === "string"
        ? profileRow.workspace_name
        : "Personal Workspace";

    const { workspaces, activeWorkspace } = await resolveUserWorkspaces(
      supabase,
      user.id,
      preferredId,
      fallbackName
    );

    metric("workspaces.listed", 1, { outcome: "success" });
    return NextResponse.json({ workspaces, activeWorkspace });
  } catch (err) {
    metric("workspaces.listed", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load workspaces.",
      },
      { status: 500 }
    );
  } finally {
    metric("workspaces.list.duration_ms", performance.now() - startedAt);
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("workspaces.created", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("workspaces.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("workspaces.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const body = rawBody as Record<string, unknown>;
    const rawName = body.name;
    if (typeof rawName !== "string") {
      metric("workspaces.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Workspace name is required." },
        { status: 400 }
      );
    }

    const name = rawName.trim();
    if (name.length === 0) {
      metric("workspaces.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Workspace name cannot be empty." },
        { status: 400 }
      );
    }

    if (name.length > MAX_WORKSPACE_NAME_LENGTH) {
      metric("workspaces.created", 1, { outcome: "validation_error" });
      return NextResponse.json(
        {
          error: `Workspace name must be ${MAX_WORKSPACE_NAME_LENGTH} characters or fewer.`,
        },
        { status: 400 }
      );
    }

    const { data: createdRow, error: insertError } = await supabase
      .from("workspaces")
      .insert({
        user_id: user.id,
        name,
      })
      .select("*")
      .single();

    if (insertError || !createdRow) {
      metric("workspaces.created", 1, { outcome: "error" });
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to create workspace." },
        { status: 500 }
      );
    }

    const workspace = normalizeWorkspaceRow(
      createdRow as Record<string, unknown>
    );

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        active_workspace_id: workspace.id,
        workspace_name: workspace.name,
      })
      .eq("id", user.id);

    if (profileError) {
      metric("workspaces.created", 1, { outcome: "error" });
      return NextResponse.json(
        { error: profileError.message },
        { status: 500 }
      );
    }

    revalidatePath("/dashboard", "layout");
    metric("workspaces.created", 1, { outcome: "success" });

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err) {
    metric("workspaces.created", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create workspace.",
      },
      { status: 500 }
    );
  } finally {
    metric("workspaces.create.duration_ms", performance.now() - startedAt);
  }
}
