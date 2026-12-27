import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { recommendModelsWithAI } from "@/lib/gemini";
import { updateBriefWithSchemaFallback } from "@/lib/supabase/briefMutations";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeAiArtifacts,
  normalizeBriefRow,
  type BriefAiArtifacts,
} from "@/types/database";

export const maxDuration = 30;

export async function POST(
  _request: NextRequest,
  ctx: RouteContext<"/api/briefs/[id]/recommend-models">
) {
  const startedAt = performance.now();

  try {
    const { id } = await ctx.params;
    if (!id) {
      return NextResponse.json(
        { error: "Brief ID is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("briefs.model_advisor", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: existingRow, error: fetchError } = await supabase
      .from("briefs")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !existingRow) {
      const status = fetchError?.code === "PGRST116" ? 404 : 500;
      metric("briefs.model_advisor", 1, {
        outcome: status === 404 ? "not_found" : "error",
      });
      return NextResponse.json(
        {
          error:
            status === 404
              ? "Brief not found."
              : fetchError?.message ?? "Failed to fetch brief.",
        },
        { status }
      );
    }

    const currentBrief = normalizeBriefRow(
      existingRow as Record<string, unknown>
    );
    const existingArtifacts = normalizeAiArtifacts(
      (existingRow as Record<string, unknown>).ai_artifacts
    );

    const recommendation = await recommendModelsWithAI(currentBrief);
    const nextArtifacts: BriefAiArtifacts = {
      ...existingArtifacts,
      model_recommendation: {
        primary_model: recommendation.primary_model,
        budget_alternative: recommendation.budget_alternative,
        recommended_stack: recommendation.recommended_stack,
        estimated_monthly_cost: recommendation.estimated_monthly_cost,
        architecture_note: recommendation.architecture_note,
        generated_at: new Date().toISOString(),
      },
    };

    const { data: updatedRow, error: updateError } =
      await updateBriefWithSchemaFallback(supabase, id, user.id, {
        ai_artifacts: nextArtifacts,
      });

    if (updateError || !updatedRow) {
      metric("briefs.model_advisor", 1, {
        outcome: "error",
        provider: recommendation.aiModel,
      });
      return NextResponse.json(
        {
          error:
            updateError?.message ??
            "Failed to persist model and stack recommendation.",
        },
        { status: 500 }
      );
    }

    revalidatePath("/dashboard");
    metric("briefs.model_advisor", 1, {
      outcome: "success",
      provider: recommendation.aiModel,
    });

    return NextResponse.json({
      brief: normalizeBriefRow(updatedRow as Record<string, unknown>),
      aiModel: recommendation.aiModel,
    });
  } catch (err) {
    metric("briefs.model_advisor", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate model and stack recommendation.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.model_advisor.duration_ms", performance.now() - startedAt);
  }
}
