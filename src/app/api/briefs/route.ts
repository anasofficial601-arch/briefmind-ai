import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { generateStructuredBrief } from "@/lib/gemini";
import { insertBriefWithSchemaFallback } from "@/lib/supabase/briefMutations";
import { resolveUserWorkspaces } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { normalizeBriefRow } from "@/types/database";

export const maxDuration = 30;

function readRequiredString(
  body: Record<string, unknown>,
  key: string
): string | null {
  const value = body[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET() {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("briefs.listed", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("active_workspace_id, workspace_name")
      .eq("id", user.id)
      .maybeSingle();

    const { activeWorkspace } = await resolveUserWorkspaces(
      supabase,
      user.id,
      typeof profileRow?.active_workspace_id === "string"
        ? profileRow.active_workspace_id
        : null,
      typeof profileRow?.workspace_name === "string"
        ? profileRow.workspace_name
        : "Personal Workspace"
    );

    const { data, error } = await supabase
      .from("briefs")
      .select("*")
      .eq("user_id", user.id)
      .eq("workspace_id", activeWorkspace.id)
      .order("created_at", { ascending: false });

    if (error) {
      metric("briefs.listed", 1, { outcome: "error" });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const briefs = Array.isArray(data)
      ? data.map((row) => normalizeBriefRow(row as Record<string, unknown>))
      : [];

    metric("briefs.listed", 1, { outcome: "success" });
    return NextResponse.json({ briefs });
  } catch (err) {
    metric("briefs.listed", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load briefs.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.list.duration_ms", performance.now() - startedAt);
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
      metric("briefs.generated", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("briefs.generated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("briefs.generated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const body = rawBody as Record<string, unknown>;
    const title = readRequiredString(body, "title");
    const clientName = readRequiredString(body, "clientName");
    const category = readRequiredString(body, "category");
    const tone = readRequiredString(body, "tone");
    const goal = readRequiredString(body, "goal");

    const missingFields: string[] = [];
    if (!title) missingFields.push("title");
    if (!clientName) missingFields.push("clientName");
    if (!category) missingFields.push("category");
    if (!tone) missingFields.push("tone");
    if (!goal) missingFields.push("goal");

    if (missingFields.length > 0) {
      metric("briefs.generated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        {
          error: `Missing required field(s): ${missingFields.join(", ")}.`,
        },
        { status: 400 }
      );
    }

    const { data: profileRow } = await supabase
      .from("profiles")
      .select("active_workspace_id, workspace_name")
      .eq("id", user.id)
      .maybeSingle();

    const { activeWorkspace } = await resolveUserWorkspaces(
      supabase,
      user.id,
      typeof profileRow?.active_workspace_id === "string"
        ? profileRow.active_workspace_id
        : null,
      typeof profileRow?.workspace_name === "string"
        ? profileRow.workspace_name
        : "Personal Workspace"
    );

    const generated = await generateStructuredBrief({
      title: title!,
      clientName: clientName!,
      category: category!,
      tone: tone!,
      goal: goal!,
    });

    const { data, error } = await insertBriefWithSchemaFallback(supabase, {
      user_id: user.id,
      workspace_id: activeWorkspace.id,
      title: title!,
      client_name: clientName!,
      category: category!,
      tone: tone!,
      goal: goal!,
      summary: generated.summary,
      deliverables: generated.deliverables,
      estimated_timeline: generated.estimated_timeline,
      status: "Draft",
    });

    if (error || !data) {
      metric("briefs.generated", 1, {
        outcome: "error",
        provider: generated.aiModel,
      });
      return NextResponse.json(
        { error: error?.message ?? "Failed to create project brief." },
        { status: 500 }
      );
    }

    revalidatePath("/dashboard");
    metric("briefs.generated", 1, {
      outcome: "success",
      provider: generated.aiModel,
    });

    return NextResponse.json(
      {
        brief: normalizeBriefRow(data as Record<string, unknown>),
        aiModel: generated.aiModel,
      },
      { status: 201 }
    );
  } catch (err) {
    metric("briefs.generated", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate project brief.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.generate.duration_ms", performance.now() - startedAt);
  }
}
