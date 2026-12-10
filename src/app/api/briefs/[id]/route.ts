import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { updateBriefWithSchemaFallback } from "@/lib/supabase/briefMutations";
import { createClient } from "@/lib/supabase/server";
import { isValidBriefStatus, normalizeBriefRow } from "@/types/database";

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/briefs/[id]">
) {
  const startedAt = performance.now();

  try {
    const { id } = await ctx.params;
    if (!id) {
      return NextResponse.json({ error: "Brief ID is required." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("briefs.updated", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("briefs.updated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("briefs.updated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const body = rawBody as Record<string, unknown>;
    const updates: Record<string, unknown> = {};

    if ("status" in body && body.status !== undefined) {
      if (!isValidBriefStatus(body.status)) {
        metric("briefs.updated", 1, { outcome: "validation_error" });
        return NextResponse.json(
          {
            error:
              'Invalid status. Allowed values are "Draft", "In Review", or "Approved".',
          },
          { status: 400 }
        );
      }
      updates.status = body.status;
    }

    if ("title" in body && body.title !== undefined) {
      if (typeof body.title !== "string" || body.title.trim().length === 0) {
        metric("briefs.updated", 1, { outcome: "validation_error" });
        return NextResponse.json(
          { error: "Title must be a non-empty string." },
          { status: 400 }
        );
      }
      updates.title = body.title.trim();
    }

    if ("summary" in body && body.summary !== undefined) {
      if (
        typeof body.summary !== "string" ||
        body.summary.trim().length === 0
      ) {
        metric("briefs.updated", 1, { outcome: "validation_error" });
        return NextResponse.json(
          { error: "Summary must be a non-empty string." },
          { status: 400 }
        );
      }
      updates.summary = body.summary.trim();
    }

    if (Object.keys(updates).length === 0) {
      metric("briefs.updated", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "No valid fields provided to update." },
        { status: 400 }
      );
    }

    const { data, error } = await updateBriefWithSchemaFallback(
      supabase,
      id,
      user.id,
      updates
    );

    if (error) {
      const status = error.code === "PGRST116" ? 404 : 500;
      metric("briefs.updated", 1, {
        outcome: status === 404 ? "not_found" : "error",
      });
      return NextResponse.json(
        {
          error:
            status === 404
              ? "Brief not found."
              : error.message,
        },
        { status }
      );
    }

    revalidatePath("/dashboard");
    metric("briefs.updated", 1, { outcome: "success" });

    return NextResponse.json({
      brief: normalizeBriefRow(data as Record<string, unknown>),
    });
  } catch (err) {
    metric("briefs.updated", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update brief.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.update.duration_ms", performance.now() - startedAt);
  }
}

export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/briefs/[id]">
) {
  const startedAt = performance.now();

  try {
    const { id } = await ctx.params;
    if (!id) {
      return NextResponse.json({ error: "Brief ID is required." }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("briefs.deleted", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("briefs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .single();

    if (error) {
      const status = error.code === "PGRST116" ? 404 : 500;
      metric("briefs.deleted", 1, {
        outcome: status === 404 ? "not_found" : "error",
      });
      return NextResponse.json(
        {
          error:
            status === 404
              ? "Brief not found."
              : error.message,
        },
        { status }
      );
    }

    revalidatePath("/dashboard");
    metric("briefs.deleted", 1, { outcome: "success" });

    return NextResponse.json({ deletedId: String(data.id) });
  } catch (err) {
    metric("briefs.deleted", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to delete brief.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.delete.duration_ms", performance.now() - startedAt);
  }
}
