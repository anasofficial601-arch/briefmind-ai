import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { insertBriefWithSchemaFallback } from "@/lib/supabase/briefMutations";
import { resolveUserWorkspaces } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { normalizeBriefRow, type Brief } from "@/types/database";

export const maxDuration = 30;

interface SampleBriefSeed {
  title: string;
  client_name: string;
  category: string;
  tone: string;
  goal: string;
  summary: string;
  deliverables: string[];
  estimated_timeline: string;
  status: "Draft" | "In Review" | "Approved";
}

const SAMPLE_BRIEFS: readonly SampleBriefSeed[] = [
  {
    title: "NexaCloud Usage & Billing Portal",
    client_name: "NexaCloud Systems",
    category: "SaaS MVP",
    tone: "Technical & Detailed",
    goal: "Give enterprise customers real-time metered API usage visibility, threshold alerts, and self-serve invoice management.",
    summary:
      "NexaCloud Usage & Billing Portal establishes an engineering-led SaaS MVP roadmap centered on real-time metering visibility and self-serve subscription governance. Designed for technical finance and DevOps buyers, the system surfaces seat utilization, cost forecasting, and automated overage guardrails inside a crisp dark workspace.",
    deliverables: [
      "Multi-tenant usage telemetry schema and Stripe metered billing webhook pipeline",
      "Interactive consumption dashboard with daily cost breakdown and anomaly alerts",
      "Role-based billing permissions for workspace admins and finance stakeholders",
      "Self-serve plan upgrade, invoice PDF archive, and payment method settings",
      "End-to-end Playwright smoke suite and production observability instrumentation",
    ],
    estimated_timeline: "5–6 Weeks",
    status: "Approved",
  },
  {
    title: "Autonomous Support Triage Agent",
    client_name: "VeloDesk AI",
    category: "AI Automation",
    tone: "Executive & Crisp",
    goal: "Classify inbound customer tickets, draft policy-grounded replies, and escalate high-priority incidents to Slack within 15 seconds.",
    summary:
      "Autonomous Support Triage Agent aligns VeloDesk AI around a deterministic LLM orchestration pipeline with human-in-the-loop review controls. By pairing structured intent classification with confidence thresholds and audit trails, support leads cut first-response times while keeping enterprise SLA accuracy intact.",
    deliverables: [
      "Inbound Zendesk & Intercom webhook ingestion with deduplication guards",
      "Structured Gemini classification schema for urgency, sentiment, and product area",
      "RAG-grounded draft reply composer with citation snippets and tone controls",
      "Confidence-gated human approval queue and instant Slack escalation alerts",
      "Evaluation dataset, latency dashboard, and fallback routing runbook",
    ],
    estimated_timeline: "3–4 Weeks",
    status: "In Review",
  },
  {
    title: "Series B Conversion Site Overhaul",
    client_name: "Kinetix Labs",
    category: "Landing Page",
    tone: "Bold & Conversion-Focused",
    goal: "Reposition Kinetix Labs for enterprise security teams and lift qualified demo bookings by 35% within 60 days of launch.",
    summary:
      "Series B Conversion Site Overhaul positions Kinetix Labs for enterprise momentum with a high-contrast dark product showcase and sharpened buyer messaging. Every section guides security leaders from interactive architecture proof to frictionless demo scheduling with measurable funnel telemetry.",
    deliverables: [
      "Enterprise positioning architecture, hero messaging, and competitor comparison matrix",
      "Interactive product tour module with live dark-mode UI state previews",
      "SOC 2 trust strip, customer ROI case study cards, and executive proof points",
      "High-intent demo booking flow integrated with HubSpot and Slack routing",
      "Sub-second Core Web Vitals optimization, technical SEO, and mobile QA",
    ],
    estimated_timeline: "2–3 Weeks",
    status: "Draft",
  },
] as const;

export async function POST() {
  const startedAt = performance.now();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("briefs.samples_loaded", 1, { outcome: "unauthorized" });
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

    const insertedBriefs: Brief[] = [];

    for (const sample of SAMPLE_BRIEFS) {
      const { data, error } = await insertBriefWithSchemaFallback(supabase, {
        user_id: user.id,
        workspace_id: activeWorkspace.id,
        title: sample.title,
        client_name: sample.client_name,
        category: sample.category,
        tone: sample.tone,
        goal: sample.goal,
        summary: sample.summary,
        deliverables: sample.deliverables,
        estimated_timeline: sample.estimated_timeline,
        status: sample.status,
      });

      if (error || !data) {
        metric("briefs.samples_loaded", 1, { outcome: "error" });
        return NextResponse.json(
          { error: error?.message ?? "Failed to insert sample briefs." },
          { status: 500 }
        );
      }

      insertedBriefs.push(normalizeBriefRow(data as Record<string, unknown>));
    }

    revalidatePath("/dashboard");
    metric("briefs.samples_loaded", 1, { outcome: "success" });

    return NextResponse.json(
      { briefs: insertedBriefs.reverse() },
      { status: 201 }
    );
  } catch (err) {
    metric("briefs.samples_loaded", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load sample briefs.",
      },
      { status: 500 }
    );
  } finally {
    metric("briefs.samples.duration_ms", performance.now() - startedAt);
  }
}
