import { GoogleGenAI, ThinkingLevel, Type, type Schema } from "@google/genai";
import {
  buildDeterministicBrief,
  type GenerateBriefInput,
} from "@/lib/ai/generateBrief";
import type {
  Brief,
  BriefAiModel,
  BriefModelRecommendationArtifact,
  BriefProposalEmailArtifact,
  BriefRoadmapArtifact,
} from "@/types/database";

export type { BriefAiModel };

export interface StructuredBriefResult {
  summary: string;
  deliverables: string[];
  estimated_timeline: string;
  aiModel: BriefAiModel;
}

export interface RefinedBriefResult {
  summary: string;
  deliverables: string[];
  estimated_timeline: string;
  aiModel: BriefAiModel;
}

export interface RoadmapWithAiResult extends BriefRoadmapArtifact {
  aiModel: BriefAiModel;
}

export interface ProposalEmailWithAiResult extends BriefProposalEmailArtifact {
  aiModel: BriefAiModel;
}

export interface ModelRecommendationWithAiResult
  extends BriefModelRecommendationArtifact {
  aiModel: BriefAiModel;
}

export type BriefModelAdvisorInput = Pick<
  Brief,
  "title" | "category" | "goal" | "executive_summary" | "deliverables"
>;

export type BriefCopilotInput = Pick<
  Brief,
  | "title"
  | "client_name"
  | "category"
  | "tone"
  | "goal"
  | "executive_summary"
  | "deliverables"
  | "timeline"
>;

const GEMINI_MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
] as const;

const BRIEF_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description:
        "A crisp 2-3 sentence executive brief tailored to the client, category, tone, and project goal.",
    },
    deliverables: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: "5",
      maxItems: "5",
      description:
        "Exactly 5 specific, actionable project deliverables written as concise strings.",
    },
    estimated_timeline: {
      type: Type.STRING,
      description:
        'Realistic delivery timeline string (e.g. "2–3 Weeks", "4–6 Weeks").',
    },
  },
  required: ["summary", "deliverables", "estimated_timeline"],
  propertyOrdering: ["summary", "deliverables", "estimated_timeline"],
};

const ROADMAP_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    phases: {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "3",
      items: {
        type: Type.OBJECT,
        properties: {
          phase: { type: Type.STRING },
          duration: { type: Type.STRING },
          focus: { type: Type.STRING },
          tasks: {
            type: Type.ARRAY,
            minItems: "3",
            maxItems: "4",
            items: { type: Type.STRING },
          },
        },
        required: ["phase", "duration", "focus", "tasks"],
        propertyOrdering: ["phase", "duration", "focus", "tasks"],
      },
    },
    risks: {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "3",
      items: {
        type: Type.OBJECT,
        properties: {
          risk: { type: Type.STRING },
          mitigation: { type: Type.STRING },
        },
        required: ["risk", "mitigation"],
        propertyOrdering: ["risk", "mitigation"],
      },
    },
    discovery_questions: {
      type: Type.ARRAY,
      minItems: "4",
      maxItems: "4",
      items: { type: Type.STRING },
    },
  },
  required: ["phases", "risks", "discovery_questions"],
  propertyOrdering: ["phases", "risks", "discovery_questions"],
};

const PROPOSAL_EMAIL_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    subject: {
      type: Type.STRING,
      description: "Concise, high-trust client email subject line.",
    },
    body: {
      type: Type.STRING,
      description:
        "Clear, well-structured plain-text email body summarizing scope, key deliverables, timeline, and next steps.",
    },
  },
  required: ["subject", "body"],
  propertyOrdering: ["subject", "body"],
};

const MODEL_RECOMMENDATION_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    primary_model: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description:
            "Exact modern AI model name (e.g., Gemini 2.5 Flash, Claude Sonnet 4, GPT-4.1).",
        },
        provider: {
          type: Type.STRING,
          description: "Model provider (e.g., Google, Anthropic, OpenAI).",
        },
        reason: {
          type: Type.STRING,
          description:
            "1-2 concise sentences explaining why this model fits the brief's reasoning, latency, or multimodal demands.",
        },
        best_for: {
          type: Type.STRING,
          description:
            "Short phrase highlighting its primary workload strength in this project.",
        },
      },
      required: ["name", "provider", "reason", "best_for"],
      propertyOrdering: ["name", "provider", "reason", "best_for"],
    },
    budget_alternative: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: "Fast, low-cost MVP alternative model name.",
        },
        provider: {
          type: Type.STRING,
          description: "Provider for the budget alternative.",
        },
        tradeoff: {
          type: Type.STRING,
          description:
            "Concise 1-sentence tradeoff compared to the primary model.",
        },
      },
      required: ["name", "provider", "tradeoff"],
      propertyOrdering: ["name", "provider", "tradeoff"],
    },
    recommended_stack: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      minItems: "3",
      maxItems: "4",
      description:
        "3-4 crisp tech stack tags (e.g., Next.js App Router, Supabase pgvector, Vercel AI SDK).",
    },
    estimated_monthly_cost: {
      type: Type.STRING,
      description:
        'Realistic MVP API cost range (e.g., "$10–$30/mo at ~1k users").',
    },
    architecture_note: {
      type: Type.STRING,
      description:
        "1 crisp sentence explaining why this model and stack setup fits the project.",
    },
  },
  required: [
    "primary_model",
    "budget_alternative",
    "recommended_stack",
    "estimated_monthly_cost",
    "architecture_note",
  ],
  propertyOrdering: [
    "primary_model",
    "budget_alternative",
    "recommended_stack",
    "estimated_monthly_cost",
    "architecture_note",
  ],
};

const SYSTEM_INSTRUCTION =
  "You are a senior creative director and technical product strategist at BriefMind AI. " +
  "Generate a tailored, concrete project brief grounded strictly in the provided project title, client/brand, category, tone, and goal. " +
  "Write summary as 2-3 crisp, non-generic sentences matching the requested tone. " +
  "Provide exactly 5 specific, actionable project deliverables (no numbering prefixes like '1.'). " +
  "Provide a realistic estimated_timeline string such as '2–3 Weeks' or '6–8 Weeks'.";

async function runGeminiJson<T>(
  options: {
    systemInstruction: string;
    prompt: string;
    schema: Schema;
    temperature?: number;
    parse: (rawText: string | undefined) => T | null;
  }
): Promise<{ data: T; aiModel: BriefAiModel } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const ai = new GoogleGenAI({ apiKey });

  for (const model of GEMINI_MODEL_CANDIDATES) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.4,
          responseMimeType: "application/json",
          responseSchema: options.schema,
          ...(model === "gemini-3.8-flash"
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          abortSignal: AbortSignal.timeout(12000),
        },
      });

      const parsed = options.parse(response.text);
      if (parsed) {
        return { data: parsed, aiModel: model };
      }
    } catch (error) {
      console.warn(
        `[BriefMind AI] Gemini model "${model}" failed; trying next fallback.`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return null;
}

function parseBriefPayload(
  rawText: string | undefined
): Omit<StructuredBriefResult, "aiModel"> | null {
  if (!rawText) return null;

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const summary =
      typeof parsed.summary === "string" ? parsed.summary.trim() : "";
    const estimatedTimeline =
      typeof parsed.estimated_timeline === "string"
        ? parsed.estimated_timeline.trim()
        : "";
    const deliverables = Array.isArray(parsed.deliverables)
      ? parsed.deliverables
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.replace(/^\d+[.)]\s*/, "").trim())
          .filter(Boolean)
          .slice(0, 5)
      : [];

    if (!summary || !estimatedTimeline || deliverables.length === 0) {
      return null;
    }

    return {
      summary,
      deliverables,
      estimated_timeline: estimatedTimeline,
    };
  } catch {
    return null;
  }
}

function parseRoadmapPayload(
  rawText: string | undefined
): Omit<RoadmapWithAiResult, "aiModel"> | null {
  if (!rawText) return null;

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const phases = Array.isArray(parsed.phases)
      ? parsed.phases
          .map((item) => {
            if (!item || typeof item !== "object" || Array.isArray(item)) {
              return null;
            }
            const record = item as Record<string, unknown>;
            const phase =
              typeof record.phase === "string" ? record.phase.trim() : "";
            const duration =
              typeof record.duration === "string" ? record.duration.trim() : "";
            const focus =
              typeof record.focus === "string" ? record.focus.trim() : "";
            const tasks = Array.isArray(record.tasks)
              ? record.tasks
                  .filter((t): t is string => typeof t === "string")
                  .map((t) => t.replace(/^[-*\d.)\s]+/, "").trim())
                  .filter(Boolean)
                  .slice(0, 4)
              : [];
            if (!phase || !duration || !focus || tasks.length === 0) {
              return null;
            }
            return { phase, duration, focus, tasks };
          })
          .filter(
            (item): item is RoadmapWithAiResult["phases"][number] =>
              item !== null
          )
          .slice(0, 3)
      : [];

    const risks = Array.isArray(parsed.risks)
      ? parsed.risks
          .map((item) => {
            if (!item || typeof item !== "object" || Array.isArray(item)) {
              return null;
            }
            const record = item as Record<string, unknown>;
            const risk =
              typeof record.risk === "string" ? record.risk.trim() : "";
            const mitigation =
              typeof record.mitigation === "string"
                ? record.mitigation.trim()
                : "";
            if (!risk || !mitigation) return null;
            return { risk, mitigation };
          })
          .filter(
            (item): item is RoadmapWithAiResult["risks"][number] =>
              item !== null
          )
          .slice(0, 3)
      : [];

    const discovery_questions = Array.isArray(parsed.discovery_questions)
      ? parsed.discovery_questions
          .filter((q): q is string => typeof q === "string")
          .map((q) => q.replace(/^\d+[.)]\s*/, "").trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];

    if (
      phases.length === 0 ||
      risks.length === 0 ||
      discovery_questions.length === 0
    ) {
      return null;
    }

    return { phases, risks, discovery_questions };
  } catch {
    return null;
  }
}

function parseProposalPayload(
  rawText: string | undefined
): Omit<ProposalEmailWithAiResult, "aiModel"> | null {
  if (!rawText) return null;

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const subject =
      typeof parsed.subject === "string" ? parsed.subject.trim() : "";
    const body = typeof parsed.body === "string" ? parsed.body.trim() : "";

    if (!subject || !body) {
      return null;
    }

    return { subject, body };
  } catch {
    return null;
  }
}

function parseModelRecommendationPayload(
  rawText: string | undefined
): Omit<ModelRecommendationWithAiResult, "aiModel"> | null {
  if (!rawText) return null;

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const rawPrimary = parsed.primary_model;
    const rawBudget = parsed.budget_alternative;

    if (
      !rawPrimary ||
      typeof rawPrimary !== "object" ||
      Array.isArray(rawPrimary) ||
      !rawBudget ||
      typeof rawBudget !== "object" ||
      Array.isArray(rawBudget)
    ) {
      return null;
    }

    const primaryRecord = rawPrimary as Record<string, unknown>;
    const budgetRecord = rawBudget as Record<string, unknown>;

    const primaryName =
      typeof primaryRecord.name === "string" ? primaryRecord.name.trim() : "";
    const primaryProvider =
      typeof primaryRecord.provider === "string"
        ? primaryRecord.provider.trim()
        : "";
    const primaryReason =
      typeof primaryRecord.reason === "string"
        ? primaryRecord.reason.trim()
        : "";
    const primaryBestFor =
      typeof primaryRecord.best_for === "string"
        ? primaryRecord.best_for.trim()
        : "";

    const budgetName =
      typeof budgetRecord.name === "string" ? budgetRecord.name.trim() : "";
    const budgetProvider =
      typeof budgetRecord.provider === "string"
        ? budgetRecord.provider.trim()
        : "";
    const budgetTradeoff =
      typeof budgetRecord.tradeoff === "string"
        ? budgetRecord.tradeoff.trim()
        : "";

    const recommended_stack = Array.isArray(parsed.recommended_stack)
      ? parsed.recommended_stack
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];

    const estimated_monthly_cost =
      typeof parsed.estimated_monthly_cost === "string"
        ? parsed.estimated_monthly_cost.trim()
        : "";
    const architecture_note =
      typeof parsed.architecture_note === "string"
        ? parsed.architecture_note.trim()
        : "";

    if (
      !primaryName ||
      !primaryProvider ||
      !primaryReason ||
      !primaryBestFor ||
      !budgetName ||
      !budgetProvider ||
      !budgetTradeoff ||
      recommended_stack.length < 3 ||
      !estimated_monthly_cost ||
      !architecture_note
    ) {
      return null;
    }

    return {
      primary_model: {
        name: primaryName,
        provider: primaryProvider,
        reason: primaryReason,
        best_for: primaryBestFor,
      },
      budget_alternative: {
        name: budgetName,
        provider: budgetProvider,
        tradeoff: budgetTradeoff,
      },
      recommended_stack,
      estimated_monthly_cost,
      architecture_note,
    };
  } catch {
    return null;
  }
}

function buildFallbackRefinement(
  brief: BriefCopilotInput,
  instruction: string
): Omit<RefinedBriefResult, "aiModel"> {
  const lower = instruction.toLowerCase();

  if (
    lower.includes("lean") ||
    lower.includes("2-week") ||
    lower.includes("2 week") ||
    lower.includes("mvp")
  ) {
    return {
      summary: `${brief.title} for ${brief.client_name} is scoped as a focused 2-week lean MVP sprint targeting core launch-critical workflows. Non-essential enhancements are deferred to Phase 2 so ${brief.client_name} can validate real user adoption and ship to production immediately.`,
      deliverables: [
        `Lean scope lock & core user flow blueprint for ${brief.client_name}`,
        `Primary ${brief.category} UI implementation using streamlined reusable components`,
        "Essential backend persistence, authentication, and core API endpoints",
        "Critical-path QA verification and responsive mobile viewport polish",
        "Production launch deployment, smoke check, and Phase 2 backlog handoff",
      ],
      estimated_timeline: "2 Weeks",
    };
  }

  if (lower.includes("technical") || lower.includes("stack")) {
    return {
      summary: `${brief.executive_summary} Technically, execution pairs a Next.js App Router TypeScript frontend with Supabase Postgres (RLS-enforced), structured server route handlers, and observability telemetry for predictable production performance.`,
      deliverables: [
        `System architecture specification (Next.js App Router, TypeScript, Tailwind) for ${brief.title}`,
        `Supabase Postgres schema, RLS policies, and typed server query layer for ${brief.client_name}`,
        "Validated API route handlers with structured error handling and rate-limit guards",
        "Automated TypeScript, lint, and end-to-end smoke verification suite",
        "CI/CD production deployment, environment configuration, and observability metrics",
      ],
      estimated_timeline: brief.timeline || "4–6 Weeks",
    };
  }

  if (lower.includes("executive") || lower.includes("proposal")) {
    return {
      summary: `Prepared for ${brief.client_name} leadership, ${brief.title} establishes a milestone-driven ${brief.category} engagement engineered to accelerate business outcomes with transparent governance. Each deliverable maps directly to measurable stakeholder value, predictable delivery velocity, and clean executive sign-off.`,
      deliverables:
        brief.deliverables.length > 0
          ? brief.deliverables.slice(0, 5)
          : [
              `Executive alignment charter & success KPIs for ${brief.client_name}`,
              `Core ${brief.category} architecture and milestone delivery plan`,
              "Stakeholder-reviewed prototypes and scope sign-off package",
              "Production-grade build with quality assurance checkpoints",
              "Launch readiness review and team enablement documentation",
            ],
      estimated_timeline: brief.timeline || "4–6 Weeks",
    };
  }

  return {
    summary: `${brief.executive_summary} Refined direction: ${instruction.trim()}.`,
    deliverables:
      brief.deliverables.length > 0
        ? brief.deliverables.slice(0, 5)
        : [
            `Updated scope alignment for ${brief.title}`,
            `Core ${brief.category} implementation tailored to ${instruction.trim()}`,
            "Stakeholder review checkpoint and acceptance sign-off",
            "Quality assurance verification across desktop and mobile",
            "Production deployment and team handoff",
          ],
    estimated_timeline: brief.timeline || "4–6 Weeks",
  };
}

function buildFallbackRoadmap(
  brief: BriefCopilotInput
): Omit<RoadmapWithAiResult, "aiModel"> {
  const deliverables = brief.deliverables;

  return {
    phases: [
      {
        phase: "Phase 1 · Discovery & Architecture",
        duration: "Week 1",
        focus: `Align ${brief.client_name} stakeholders on scope boundaries, data models, and core acceptance criteria.`,
        tasks: [
          `Audit existing assets and confirm success metrics for ${brief.title}`,
          `Finalize ${brief.category} architecture, user flows, and technical constraints`,
          deliverables[0] ?? "Approve milestone plan and delivery checklist",
        ],
      },
      {
        phase: "Phase 2 · Core Build & Integration",
        duration: "Weeks 2–3",
        focus:
          "Ship end-to-end functional slices with weekly stakeholder review checkpoints.",
        tasks: [
          deliverables[1] ?? "Implement primary user-facing workflows and UI states",
          deliverables[2] ?? "Wire backend APIs, persistence, and validation rules",
          deliverables[3] ?? "Conduct mid-sprint review and iterate on stakeholder feedback",
        ],
      },
      {
        phase: "Phase 3 · QA, Polish & Launch",
        duration: "Final Week",
        focus:
          "Harden edge cases, validate responsiveness, and execute smooth production handoff.",
        tasks: [
          deliverables[4] ?? "Run cross-browser and mobile viewport QA verification",
          "Complete production deployment checks and telemetry validation",
          `Deliver launch runbook and executive handoff to ${brief.client_name}`,
        ],
      },
    ],
    risks: [
      {
        risk: "Mid-sprint scope expansion delaying target launch date",
        mitigation:
          "Lock Phase 1 deliverables upfront and route net-new requests into a post-launch Phase 2 backlog.",
      },
      {
        risk: "Delayed stakeholder feedback or third-party credential access",
        mitigation:
          "Confirm API keys, brand assets, and designated approver SLA during kickoff week.",
      },
      {
        risk: "Edge-case regressions on mobile viewports or external API failures",
        mitigation:
          "Enforce responsive QA at 375px/1440px and implement deterministic fallbacks on external calls.",
      },
    ],
    discovery_questions: [
      `Who holds final sign-off authority at ${brief.client_name} for each milestone review?`,
      `Which single KPI will determine whether ${brief.title} succeeded 30 days after launch?`,
      "Are there existing brand guidelines, APIs, or compliance constraints we must integrate on day one?",
      `What is the hard target launch window driving the ${brief.timeline} timeline?`,
    ],
  };
}

function buildFallbackProposalEmail(
  brief: BriefCopilotInput
): Omit<ProposalEmailWithAiResult, "aiModel"> {
  const deliverablesList = (
    brief.deliverables.length > 0
      ? brief.deliverables
      : [
          "Structured discovery and architecture alignment",
          "Core product implementation and review checkpoints",
          "Quality assurance and production launch handoff",
        ]
  )
    .map((item, idx) => `${idx + 1}. ${item}`)
    .join("\n");

  return {
    subject: `Proposal & Scope Summary: ${brief.title} (${brief.client_name})`,
    body: [
      `Hi ${brief.client_name} team,`,
      "",
      `Thank you for sharing the goals for ${brief.title}. Following our alignment, here is the structured scope summary, key deliverables, and estimated timeline for your review:`,
      "",
      "Executive Overview",
      brief.executive_summary,
      "",
      "Key Deliverables",
      deliverablesList,
      "",
      `Estimated Timeline: ${brief.timeline}`,
      "",
      "Next Steps",
      "Please reply with any adjustments to priorities or scope, or confirm approval so we can lock kickoff dates and begin Phase 1 discovery.",
      "",
      "Best regards,",
      "BriefMind Studio Team",
    ].join("\n"),
  };
}

function buildFallbackModelRecommendation(
  brief: BriefModelAdvisorInput
): Omit<ModelRecommendationWithAiResult, "aiModel"> {
  const haystack = [
    brief.title,
    brief.category,
    brief.goal ?? "",
    brief.executive_summary,
    brief.deliverables.join(" "),
  ]
    .join(" ")
    .toLowerCase();

  const needsHeavyReasoning =
    haystack.includes("agent") ||
    haystack.includes("workflow") ||
    haystack.includes("analytics") ||
    haystack.includes("qualification") ||
    haystack.includes("scoring") ||
    haystack.includes("audit") ||
    haystack.includes("automation");

  const needsMultimodal =
    haystack.includes("video") ||
    haystack.includes("audio") ||
    haystack.includes("image") ||
    haystack.includes("voice") ||
    haystack.includes("vision") ||
    haystack.includes("pdf") ||
    haystack.includes("document");

  const isMarketing =
    brief.category.toLowerCase().includes("landing") ||
    brief.category.toLowerCase().includes("brand");

  if (needsMultimodal) {
    return {
      primary_model: {
        name: "Gemini 2.5 Flash",
        provider: "Google",
        reason:
          "Handles native text, image, audio, and document inputs with low latency and strong structured JSON adherence.",
        best_for: "Multimodal extraction & fast UI workflows",
      },
      budget_alternative: {
        name: "Gemini 2.5 Flash-Lite",
        provider: "Google",
        tradeoff:
          "Lower per-token cost and faster turnaround, with slightly less accuracy on dense visual or multi-step reasoning.",
      },
      recommended_stack: [
        "Next.js App Router",
        "Supabase Storage & Postgres",
        "Vercel AI SDK",
        "Google GenAI SDK",
      ],
      estimated_monthly_cost: "$15–$40/mo at ~1k users",
      architecture_note:
        "Pair signed direct uploads to Supabase Storage with server-side multimodal extraction routes and strict JSON schema validation.",
    };
  }

  if (needsHeavyReasoning) {
    return {
      primary_model: {
        name: "Claude Sonnet 4",
        provider: "Anthropic",
        reason:
          "Delivers reliable multi-step reasoning, precise tool calling, and nuanced instruction following for complex workflows.",
        best_for: "Structured tool calls & agentic routing",
      },
      budget_alternative: {
        name: "Gemini 2.5 Flash-Lite",
        provider: "Google",
        tradeoff:
          "Significantly cheaper for high-volume classification and triage, though complex edge cases benefit from a stronger reviewer pass.",
      },
      recommended_stack: [
        "Next.js App Router",
        "Supabase pgvector",
        "Vercel AI SDK",
        "Zod Structured Outputs",
      ],
      estimated_monthly_cost: "$25–$65/mo at ~1k users",
      architecture_note:
        "Use a tiered pipeline where a fast Flash-Lite pass filters and classifies inputs before invoking the primary model for high-value decisions.",
    };
  }

  if (isMarketing) {
    return {
      primary_model: {
        name: "GPT-4.1 mini",
        provider: "OpenAI",
        reason:
          "Balances crisp brand copywriting, predictable formatting, and snappy response times for interactive web experiences.",
        best_for: "Conversion copy & interactive lead tools",
      },
      budget_alternative: {
        name: "Gemini 2.5 Flash-Lite",
        provider: "Google",
        tradeoff:
          "Near-zero MVP inference cost with instant streaming, requiring tighter prompt guardrails for refined brand voice.",
      },
      recommended_stack: [
        "Next.js App Router",
        "Tailwind CSS",
        "Vercel AI SDK",
        "Supabase Postgres",
      ],
      estimated_monthly_cost: "$5–$15/mo at ~1k users",
      architecture_note:
        "Keep inference stateless behind rate-limited route handlers and cache reusable prompt outputs to protect margins on high-traffic pages.",
    };
  }

  return {
    primary_model: {
      name: "Gemini 2.5 Flash",
      provider: "Google",
      reason:
        "Offers the strongest latency-to-quality ratio for general SaaS workflows, structured generation, and reliable JSON outputs.",
      best_for: "Balanced product features & structured output",
    },
    budget_alternative: {
      name: "Gemini 2.5 Flash-Lite",
      provider: "Google",
      tradeoff:
        "Cuts MVP API spend substantially with faster TTFB, at the cost of shallower synthesis on ambiguous long-form prompts.",
    },
    recommended_stack: [
      "Next.js App Router",
      "Supabase Postgres (RLS)",
      "Vercel AI SDK",
      "TypeScript",
    ],
    estimated_monthly_cost: "$10–$30/mo at ~1k users",
    architecture_note:
      "Route all model calls through typed server handlers backed by Postgres RLS so prompts, usage telemetry, and fallback logic stay centralized.",
  };
}

/**
 * Server-only helper that synthesizes a structured project brief with Google Gemini
 * (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` retry fallback) and falls back
 * gracefully to a deterministic generator if GEMINI_API_KEY is missing or rate-limited.
 */
export async function generateStructuredBrief({
  title,
  clientName,
  category,
  tone,
  goal,
}: GenerateBriefInput): Promise<StructuredBriefResult> {
  const prompt = [
    `Project Title: ${title}`,
    `Client / Brand: ${clientName}`,
    `Category: ${category}`,
    `Requested Tone: ${tone}`,
    `Project Goal: ${goal}`,
  ].join("\n");

  const aiResult = await runGeminiJson({
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt,
    schema: BRIEF_RESPONSE_SCHEMA,
    temperature: 0.4,
    parse: parseBriefPayload,
  });

  if (aiResult) {
    return {
      ...aiResult.data,
      aiModel: aiResult.aiModel,
    };
  }

  return {
    ...buildDeterministicBrief({ title, clientName, category, tone, goal }),
    aiModel: "fallback",
  };
}

/** Refines an existing brief's summary, deliverables, and timeline based on user instruction. */
export async function refineBriefWithAI(
  brief: BriefCopilotInput,
  instruction: string
): Promise<RefinedBriefResult> {
  const prompt = [
    `Project Title: ${brief.title}`,
    `Client / Brand: ${brief.client_name}`,
    `Category: ${brief.category}`,
    `Current Tone: ${brief.tone ?? "Executive & Crisp"}`,
    `Current Timeline: ${brief.timeline}`,
    `Current Executive Summary: ${brief.executive_summary}`,
    `Current Deliverables:\n${brief.deliverables.map((d, i) => `${i + 1}. ${d}`).join("\n")}`,
    "",
    `Refinement Instruction: ${instruction.trim()}`,
  ].join("\n");

  const aiResult = await runGeminiJson({
    systemInstruction:
      "You are a senior product strategist and creative director refining an existing client project brief. " +
      "Apply the user's Refinement Instruction cleanly while preserving specific client/project context. " +
      "Return a crisp 2-3 sentence summary, exactly 5 specific actionable deliverables (without numbering prefixes), and an updated estimated_timeline string.",
    prompt,
    schema: BRIEF_RESPONSE_SCHEMA,
    temperature: 0.35,
    parse: parseBriefPayload,
  });

  if (aiResult) {
    return {
      ...aiResult.data,
      aiModel: aiResult.aiModel,
    };
  }

  return {
    ...buildFallbackRefinement(brief, instruction),
    aiModel: "fallback",
  };
}

/** Generates a 3-phase execution roadmap, 3 risks/mitigations, and 4 client discovery questions. */
export async function generateRoadmapWithAI(
  brief: BriefCopilotInput
): Promise<RoadmapWithAiResult> {
  const prompt = [
    `Project Title: ${brief.title}`,
    `Client / Brand: ${brief.client_name}`,
    `Category: ${brief.category}`,
    `Estimated Timeline: ${brief.timeline}`,
    `Executive Summary: ${brief.executive_summary}`,
    `Deliverables:\n${brief.deliverables.map((d, i) => `${i + 1}. ${d}`).join("\n")}`,
  ].join("\n");

  const aiResult = await runGeminiJson({
    systemInstruction:
      "You are a principal delivery lead creating an execution roadmap and risk audit for a client project brief. " +
      "Return exactly 3 sequential milestone phases (each with phase, duration, focus, and 3-4 concrete tasks), " +
      "exactly 3 realistic project risks paired with actionable mitigations, " +
      "and exactly 4 sharp client discovery questions to de-risk kickoff.",
    prompt,
    schema: ROADMAP_RESPONSE_SCHEMA,
    temperature: 0.35,
    parse: parseRoadmapPayload,
  });

  if (aiResult) {
    return {
      ...aiResult.data,
      aiModel: aiResult.aiModel,
    };
  }

  return {
    ...buildFallbackRoadmap(brief),
    aiModel: "fallback",
  };
}

/** Generates a concise, high-trust client proposal email summarizing scope, deliverables, and timeline. */
export async function generateProposalEmailWithAI(
  brief: BriefCopilotInput
): Promise<ProposalEmailWithAiResult> {
  const prompt = [
    `Project Title: ${brief.title}`,
    `Client / Brand: ${brief.client_name}`,
    `Category: ${brief.category}`,
    `Tone: ${brief.tone ?? "Executive & Crisp"}`,
    `Estimated Timeline: ${brief.timeline}`,
    `Executive Summary: ${brief.executive_summary}`,
    `Deliverables:\n${brief.deliverables.map((d, i) => `${i + 1}. ${d}`).join("\n")}`,
  ].join("\n");

  const aiResult = await runGeminiJson({
    systemInstruction:
      "You are a senior agency partner drafting a clear, high-trust client proposal email. " +
      "Return a concise subject line and a well-structured plain-text email body (no markdown hashes or emojis) summarizing scope, key deliverables, estimated timeline, and immediate next steps.",
    prompt,
    schema: PROPOSAL_EMAIL_RESPONSE_SCHEMA,
    temperature: 0.4,
    parse: parseProposalPayload,
  });

  if (aiResult) {
    return {
      ...aiResult.data,
      aiModel: aiResult.aiModel,
    };
  }

  return {
    ...buildFallbackProposalEmail(brief),
    aiModel: "fallback",
  };
}

/**
 * Recommends an optimal primary AI model, low-cost MVP alternative, tech stack,
 * estimated monthly API cost, and architecture note tailored to the brief.
 */
export async function recommendModelsWithAI(
  brief: BriefModelAdvisorInput
): Promise<ModelRecommendationWithAiResult> {
  const prompt = [
    `Project Title: ${brief.title}`,
    `Category: ${brief.category}`,
    `Goal: ${brief.goal ?? "Not specified"}`,
    `Summary: ${brief.executive_summary}`,
    `Deliverables:\n${
      brief.deliverables.length > 0
        ? brief.deliverables.map((d, i) => `${i + 1}. ${d}`).join("\n")
        : "Not specified"
    }`,
  ].join("\n");

  const aiResult = await runGeminiJson({
    systemInstruction:
      "You are a principal AI architect and technical advisor at BriefMind AI. " +
      "Analyze the project brief's title, category, goal, summary, and deliverables to recommend the optimal AI model and tech stack. " +
      "Choose a modern primary_model (e.g., Gemini 2.5 Flash, Claude Sonnet 4, GPT-4.1, Gemini 2.5 Pro) based on reasoning vs latency vs multimodal needs, " +
      "plus a fast low-cost budget_alternative for an MVP with an honest tradeoff. " +
      "Provide 3-4 crisp recommended_stack tags (no duplicates), a realistic estimated_monthly_cost range (e.g., \"$10–$30/mo at ~1k users\"), " +
      "and 1 crisp architecture_note sentence with zero emojis or marketing fluff.",
    prompt,
    schema: MODEL_RECOMMENDATION_RESPONSE_SCHEMA,
    temperature: 0.3,
    parse: parseModelRecommendationPayload,
  });

  if (aiResult) {
    return {
      ...aiResult.data,
      aiModel: aiResult.aiModel,
    };
  }

  return {
    ...buildFallbackModelRecommendation(brief),
    aiModel: "fallback",
  };
}
