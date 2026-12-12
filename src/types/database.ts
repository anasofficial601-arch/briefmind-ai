export type PlanTier = "Starter" | "Pro" | "Agency";

export type BriefStatus = "Draft" | "In Review" | "Approved";

export type BriefAiModel =
  | "gemini-3.8-flash"
  | "gemini-3.5-flash-lite"
  | "fallback";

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
  plan: PlanTier;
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

export function normalizeBriefRow(raw: Record<string, unknown>): Brief {
  const tone = readString(raw, ["tone"]);
  const goal = readString(raw, ["goal"]);

  return {
    id: readString(raw, ["id"]),
    user_id: readString(raw, ["user_id"]),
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
    created_at: readString(
      raw,
      ["created_at"],
      new Date(0).toISOString()
    ),
    updated_at:
      typeof raw.updated_at === "string" ? raw.updated_at : null,
  };
}
