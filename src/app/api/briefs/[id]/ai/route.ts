import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  generateProposalEmailWithAI,
  generateRoadmapWithAI,
  refineBriefWithAI,
} from "@/lib/gemini";
import { updateBriefWithSchemaFallback } from "@/lib/supabase/briefMutations";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeAiArtifacts,
  normalizeBriefRow,
  type BriefAiArtifacts,
  type BriefAiModel,
} from "@/types/database";

export const maxDuration = 30;

type AiCopilotAction = "refine" | "roadmap" | "proposal";

function isValidAction(value: unknown): value is AiCopilotAction {
  return value === "refine" || value === "roadmap" || value === "proposal";
}

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/briefs/[id]/ai">
) {
  const startedAt = performance.now();
  let actionTag: string = "unknown";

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
      metric("briefs.ai_copilot", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      metric("briefs.ai_copilot", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      metric("briefs.ai_copilot", 1, { outcome: "validation_error" });
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }

    const body = rawBody as Record<string, unknown>;
    if (!isValidAction(body.action)) {
      metric("briefs.ai_copilot", 1, { outcome: "validation_error" });
      return NextResponse.json(
        {
          error:
            'Invalid action. Allowed values are "refine", "roadmap", or "proposal".',
        },
        { status: 400 }
      );
    }

    const action = body.action;
    actionTag = action;

    const instruction =
      typeof body.instruction === "string" ? body.instruction.trim() : "";

    if (action === "refine" && instruction.length === 0) {
      metric("briefs.ai_copilot", 1, {
        outcome: "validation_error",
        action,
      });
      return NextResponse.json(
        { error: "A refinement instruction is required." },
        { status: 400 }
      );
    }

    const { data: existingRow, error: fetchError } = await supabase
      .from("briefs")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !existingRow) {
      const status = fetchError?.code === "PGRST116" ? 404 : 500;
      metric("briefs.ai_copilot", 1, {
        outcome: status === 404 ? "not_found" : "error",
        action,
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

    let updates: Record<string, unknown>;
    let aiModel: BriefAiModel;

    if (action === "refine") {
      const refined = await refineBriefWithAI(currentBrief, instruction);
      aiModel = refined.aiModel;
      updates = {
        summary: refined.summary,
        deliverables: refined.deliverables,
        estimated_timeline: refined.estimated_timeline,
      };
    } else if (action === "roadmap") {
      const roadmap = await generateRoadmapWithAI(currentBrief);
      aiModel = roadmap.aiModel;
      const nextArtifacts: BriefAiArtifacts = {
        ...existingArtifacts,
        roadmap: {
          phases: roadmap.phases,
          risks: roadmap.risks,
          discovery_questions: roadmap.discovery_questions,
          generated_at: new Date().toISOString(),
        },
      };
      updates = {
        ai_artifacts: nextArtifacts,
      };
    } else {
      const proposal = await generateProposalEmailWithAI(currentBrief);
      aiModel = proposal.aiModel;
      const nextArtifacts: BriefAiArtifacts = {
        ...existingArtifacts,
        proposal: {
          subject: proposal.subject,
          body: proposal.body,
          generated_at: new Date().toISOString(),
        },
      };
      updates = {
        ai_artifacts: nextArtifacts,
      };
    }

    const { data: updatedRow, error: updateError } =
      await updateBriefWithSchemaFallback(supabase, id, user.id, updates);

    if (updateError || !updatedRow) {
      metric("briefs.ai_copilot", 1, {
        outcome: "error",
        action,
        provider: aiModel,
      });
      return NextResponse.json(
        {
          error:
            updateError?.message ?? "Failed to persist AI co-pilot updates.",
        },
        { status: 500 }
      );
    }

    revalidatePath("/dashboard");
    metric("briefs.ai_copilot", 1, {
      outcome: "success",
      action,
      provider: aiModel,
    });

    return NextResponse.json({
      brief: normalizeBriefRow(updatedRow as Record<string, unknown>),
      aiModel,
    });
  } catch (err) {
    metric("briefs.ai_copilot", 1, {
      outcome: "error",
      action: actionTag,
    });
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to run AI co-pilot action.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.ai_copilot.duration_ms", performance.now() - startedAt, {
      action: actionTag,
    });
  }
}
