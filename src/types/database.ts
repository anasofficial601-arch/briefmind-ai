export type PlanTier = "Starter" | "Pro" | "Agency";

export type BriefStatus = "Draft" | "In Review" | "Approved";

export type BriefAiModel =
  | "gemini-3.8-flash"
  | "gemini-3.5-flash-lite"
  | "fallback";

export interface BriefRoadmapPhase {
  phase: string;
  duration: string;
  focus: string;
  tasks: string[];
}

export interface BriefRoadmapRisk {
  risk: string;
  mitigation: string;
}

export interface BriefRoadmapArtifact {
  phases: BriefRoadmapPhase[];
  risks: BriefRoadmapRisk[];
  discovery_questions: string[];
  generated_at?: string;
}

export interface BriefProposalEmailArtifact {
  subject: string;
  body: string;
  generated_at?: string;
}

export interface BriefModelRecommendationPrimary {
  name: string;
  provider: string;
  reason: string;
  best_for: string;
}

export interface BriefModelRecommendationBudget {
  name: string;
  provider: string;
  tradeoff: string;
}

export interface BriefModelRecommendationArtifact {
  primary_model: BriefModelRecommendationPrimary;
  budget_alternative: BriefModelRecommendationBudget;
  recommended_stack: string[];
  estimated_monthly_cost: string;
  architecture_note: string;
  generated_at?: string;
}

export interface BriefAiArtifacts {
  roadmap?: BriefRoadmapArtifact;
  proposal?: BriefProposalEmailArtifact;
  model_recommendation?: BriefModelRecommendationArtifact;
}

export const BRIEF_CATEGORIES = [
  "SaaS MVP",
  "Landing Page",
  "AI Automation",
  "Brand Campaign",
  "Mobile App",
] as const;

export const BRIEF_TONES = [
  "Executive & Crisp",
  "Technical & Detailed",
  "Bold & Conversion-Focused",
] as const;

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  workspace_name: string | null;
  active_workspace_id: string | null;
  plan: PlanTier;
}

export interface Workspace {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string | null;
}

export interface DashboardUser {
  id: string;
  email: string | null;
  fullName: string | null;
  workspaceName: string | null;
}

export interface Brief {
  id: string;
  user_id: string;
  workspace_id: string | null;
  title: string;
  client_name: string;
  category: string;
  tone: string | null;
  goal: string | null;
  timeline: string;
  status: BriefStatus;
  executive_summary: string;
  deliverables: string[];
  budget: string | null;
  ai_artifacts: BriefAiArtifacts;
  created_at: string;
  updated_at: string | null;
}

export function normalizePlanTier(value: unknown): PlanTier {
  if (typeof value !== "string") return "Starter";
  const normalized = value.trim().toLowerCase();
  if (normalized === "pro") return "Pro";
  if (normalized === "agency") return "Agency";
  return "Starter";
}

export function normalizeBriefStatus(value: unknown): BriefStatus {
  if (typeof value !== "string") return "Draft";
  const normalized = value.trim().toLowerCase();
  if (normalized === "approved") return "Approved";
  if (normalized === "in review" || normalized === "in_review") {
    return "In Review";
  }
  return "Draft";
}

export function isValidBriefStatus(value: unknown): value is BriefStatus {
  return value === "Draft" || value === "In Review" || value === "Approved";
}

function normalizeDeliverables(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          const record = item as Record<string, unknown>;
          const candidate =
            record.title ?? record.label ?? record.text ?? record.name;
          if (typeof candidate === "string") return candidate.trim();
        }
        return "";
      })
      .filter(Boolean);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return normalizeDeliverables(parsed);
      }
    } catch {
      return trimmed
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
        .filter(Boolean);
    }
  }

  return [];
}

function normalizeRoadmapArtifact(
  value: unknown
): BriefRoadmapArtifact | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const record = value as Record<string, unknown>;
  const phases = Array.isArray(record.phases)
    ? record.phases
        .map((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) {
            return null;
          }
          const phaseRecord = item as Record<string, unknown>;
          const phase =
            typeof phaseRecord.phase === "string"
              ? phaseRecord.phase.trim()
              : "";
          const duration =
            typeof phaseRecord.duration === "string"
              ? phaseRecord.duration.trim()
              : "";
          const focus =
            typeof phaseRecord.focus === "string"
              ? phaseRecord.focus.trim()
              : "";
          const tasks = Array.isArray(phaseRecord.tasks)
            ? phaseRecord.tasks
                .filter((task): task is string => typeof task === "string")
                .map((task) => task.trim())
                .filter(Boolean)
            : [];
          if (!phase || !focus) return null;
          return {
            phase,
            duration: duration || "TBD",
            focus,
            tasks,
          };
        })
        .filter((item): item is BriefRoadmapPhase => item !== null)
    : [];

  const risks = Array.isArray(record.risks)
    ? record.risks
        .map((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) {
            return null;
          }
          const riskRecord = item as Record<string, unknown>;
          const risk =
            typeof riskRecord.risk === "string" ? riskRecord.risk.trim() : "";
          const mitigation =
            typeof riskRecord.mitigation === "string"
              ? riskRecord.mitigation.trim()
              : "";
          if (!risk || !mitigation) return null;
          return { risk, mitigation };
        })
        .filter((item): item is BriefRoadmapRisk => item !== null)
    : [];

  const discovery_questions = Array.isArray(record.discovery_questions)
    ? record.discovery_questions
        .filter((q): q is string => typeof q === "string")
        .map((q) => q.trim())
        .filter(Boolean)
    : [];

  if (phases.length === 0 && risks.length === 0 && discovery_questions.length === 0) {
    return undefined;
  }

  return {
    phases,
    risks,
    discovery_questions,
    ...(typeof record.generated_at === "string"
      ? { generated_at: record.generated_at }
      : {}),
  };
}

function normalizeProposalArtifact(
  value: unknown
): BriefProposalEmailArtifact | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const record = value as Record<string, unknown>;
  const subject =
    typeof record.subject === "string" ? record.subject.trim() : "";
  const body = typeof record.body === "string" ? record.body.trim() : "";

  if (!subject || !body) {
    return undefined;
  }

  return {
    subject,
    body,
    ...(typeof record.generated_at === "string"
      ? { generated_at: record.generated_at }
      : {}),
  };
}

function normalizeModelRecommendationArtifact(
  value: unknown
): BriefModelRecommendationArtifact | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const record = value as Record<string, unknown>;
  const rawPrimary = record.primary_model;
  const rawBudget = record.budget_alternative;

  if (
    !rawPrimary ||
    typeof rawPrimary !== "object" ||
    Array.isArray(rawPrimary) ||
    !rawBudget ||
    typeof rawBudget !== "object" ||
    Array.isArray(rawBudget)
  ) {
    return undefined;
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
    typeof primaryRecord.reason === "string" ? primaryRecord.reason.trim() : "";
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

  const recommendedStack = Array.isArray(record.recommended_stack)
    ? record.recommended_stack
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const estimatedMonthlyCost =
    typeof record.estimated_monthly_cost === "string"
      ? record.estimated_monthly_cost.trim()
      : "";
  const architectureNote =
    typeof record.architecture_note === "string"
      ? record.architecture_note.trim()
      : "";

  if (
    !primaryName ||
    !primaryProvider ||
    !primaryReason ||
    !primaryBestFor ||
    !budgetName ||
    !budgetProvider ||
    !budgetTradeoff ||
    recommendedStack.length === 0 ||
    !estimatedMonthlyCost ||
    !architectureNote
  ) {
    return undefined;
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
    recommended_stack: recommendedStack,
    estimated_monthly_cost: estimatedMonthlyCost,
    architecture_note: architectureNote,
    ...(typeof record.generated_at === "string"
      ? { generated_at: record.generated_at }
      : {}),
  };
}

export function normalizeAiArtifacts(value: unknown): BriefAiArtifacts {
  let rawObject: unknown = value;

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return {};
    try {
      rawObject = JSON.parse(trimmed);
    } catch {
      return {};
    }
  }

  if (!rawObject || typeof rawObject !== "object" || Array.isArray(rawObject)) {
    return {};
  }

  const record = rawObject as Record<string, unknown>;
  const roadmap = normalizeRoadmapArtifact(record.roadmap);
  const proposal = normalizeProposalArtifact(record.proposal);
  const model_recommendation = normalizeModelRecommendationArtifact(
    record.model_recommendation
  );

  return {
    ...(roadmap ? { roadmap } : {}),
    ...(proposal ? { proposal } : {}),
    ...(model_recommendation ? { model_recommendation } : {}),
  };
}

function readString(
  row: Record<string, unknown>,
  keys: string[],
  fallback = ""
): string {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return fallback;
}

export function normalizeWorkspaceRow(raw: Record<string, unknown>): Workspace {
  return {
    id: readString(raw, ["id"]),
    user_id: readString(raw, ["user_id"]),
    name: readString(raw, ["name"], "Personal Workspace"),
    created_at: readString(raw, ["created_at"], new Date(0).toISOString()),
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : null,
  };
}

export function normalizeBriefRow(raw: Record<string, unknown>): Brief {
  const tone = readString(raw, ["tone"]);
  const goal = readString(raw, ["goal"]);

  return {
    id: readString(raw, ["id"]),
    user_id: readString(raw, ["user_id"]),
    workspace_id: readString(raw, ["workspace_id"]) || null,
    title: readString(raw, ["title", "project_title"], "Untitled Brief"),
    client_name: readString(
      raw,
      ["client_name", "client"],
      "Internal Client"
    ),
    category: readString(raw, ["category"], "General"),
    tone: tone || null,
    goal: goal || null,
    timeline: readString(
      raw,
      ["estimated_timeline", "timeline"],
      "TBD"
    ),
    status: normalizeBriefStatus(raw.status),
    executive_summary: readString(
      raw,
      ["summary", "executive_summary", "overview"],
      "No executive summary provided yet."
    ),
    deliverables: normalizeDeliverables(raw.deliverables),
    budget:
      typeof raw.budget === "string" && raw.budget.trim().length > 0
        ? raw.budget.trim()
        : null,
    ai_artifacts: normalizeAiArtifacts(raw.ai_artifacts),
    created_at: readString(
      raw,
      ["created_at"],
      new Date(0).toISOString()
    ),
    updated_at:
      typeof raw.updated_at === "string" ? raw.updated_at : null,
  };
}
