"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  Layers,
  ListChecks,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import {
  useDashboard,
  type BriefTemplatePrefill,
} from "@/components/dashboard/DashboardContext";
import BriefDetailDrawer from "@/components/dashboard/BriefDetailDrawer";
import StatusBadge from "@/components/dashboard/StatusBadge";
import { formatBriefDate } from "@/components/dashboard/briefStatus";
import {
  normalizeBriefRow,
  type Brief,
  type BriefStatus,
} from "@/types/database";

interface BriefsWorkspaceProps {
  initialBriefs: Brief[];
  loadError?: string | null;
}

type StatusFilter = "All" | BriefStatus;

const STATUS_FILTER_PILLS: readonly StatusFilter[] = [
  "All",
  "Draft",
  "In Review",
  "Approved",
] as const;

interface QuickStartTemplate {
  id: string;
  label: string;
  prefill: BriefTemplatePrefill;
}

const QUICK_START_TEMPLATES: readonly QuickStartTemplate[] = [
  {
    id: "saas-mvp",
    label: "⚡ SaaS MVP Brief",
    prefill: {
      title: "Multi-Tenant Analytics SaaS MVP",
      clientName: "StrataMetrics",
      category: "SaaS MVP",
      tone: "Technical & Detailed",
      goal: "Launch a self-serve B2B analytics MVP with team workspaces, role-based permissions, Stripe billing, and real-time cohort reporting in 6 weeks.",
    },
  },
  {
    id: "ai-agent",
    label: "🤖 AI Agent Workflow",
    prefill: {
      title: "Inbound Lead Qualification Agent",
      clientName: "RevOps Studio",
      category: "AI Automation",
      tone: "Executive & Crisp",
      goal: "Automate inbound form enrichment, ICP scoring, and personalized Slack routing using Gemini structured outputs with human approval checkpoints.",
    },
  },
  {
    id: "landing-redesign",
    label: "🎨 Landing Page Redesign",
    prefill: {
      title: "Enterprise Product Launch Redesign",
      clientName: "Luminary Cloud",
      category: "Landing Page",
      tone: "Bold & Conversion-Focused",
      goal: "Elevate brand positioning with a high-contrast dark UI showcase, interactive ROI calculator, and frictionless demo booking flow to lift conversions by 30%.",
    },
  },
] as const;

const CLIENT_AVATAR_TONES = [
  "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  "bg-violet-500/15 text-violet-300 border-violet-500/30",
  "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "bg-sky-500/15 text-sky-300 border-sky-500/30",
] as const;

function getClientInitial(clientName: string): string {
  const trimmed = clientName.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "B";
}

function getClientAvatarTone(clientName: string): string {
  const code = clientName.trim().charCodeAt(0) || 0;
  return CLIENT_AVATAR_TONES[code % CLIENT_AVATAR_TONES.length];
}

function formatHoursSaved(totalBriefs: number): string {
  const hours = totalBriefs * 2.5;
  return Number.isInteger(hours) ? `${hours} hrs` : `${hours.toFixed(1)} hrs`;
}

function formatDeliverablesCount(count: number): string {
  return `${count} ${count === 1 ? "deliverable" : "deliverables"}`;
}

export default function BriefsWorkspace({
  initialBriefs,
  loadError = null,
}: BriefsWorkspaceProps) {
  const router = useRouter();
  const { openNewBriefModal, registerBriefCreatedHandler } = useDashboard();

  const [prependedBriefs, setPrependedBriefs] = useState<Brief[]>([]);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, BriefStatus>
  >({});
  const [deletedIds, setDeletedIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [deletingRowId, setDeletingRowId] = useState<string | null>(null);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [sampleFeedback, setSampleFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    return registerBriefCreatedHandler((newBrief) => {
      setActionError(null);
      setDeletedIds((prev) => {
        if (!prev[newBrief.id]) return prev;
        const next = { ...prev };
        delete next[newBrief.id];
        return next;
      });
      setPrependedBriefs((prev) => [
        newBrief,
        ...prev.filter((item) => item.id !== newBrief.id),
      ]);
    });
  }, [registerBriefCreatedHandler]);

  useEffect(() => {
    if (!sampleFeedback) return;
    const timer = window.setTimeout(() => setSampleFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [sampleFeedback]);

  const briefs = useMemo(() => {
    const seen = new Set<string>();
    const combined: Brief[] = [];

    for (const brief of [...prependedBriefs, ...initialBriefs]) {
      if (seen.has(brief.id) || deletedIds[brief.id]) continue;
      seen.add(brief.id);

      const overrideStatus = statusOverrides[brief.id];
      combined.push(
        overrideStatus ? { ...brief, status: overrideStatus } : brief
      );
    }

    return combined;
  }, [prependedBriefs, initialBriefs, statusOverrides, deletedIds]);

  const workspaceError = actionError ?? loadError;

  const counts = useMemo(() => {
    let approved = 0;
    let inReview = 0;
    let draft = 0;

    for (const brief of briefs) {
      if (brief.status === "Approved") approved += 1;
      else if (brief.status === "In Review") inReview += 1;
      else draft += 1;
    }

    return {
      total: briefs.length,
      approved,
      inReview,
      draft,
    };
  }, [briefs]);

  const pipeline = useMemo(() => {
    const total = counts.total;
    if (total === 0) {
      return {
        draftPct: 0,
        reviewPct: 0,
        approvedPct: 0,
      };
    }

    return {
      draftPct: Math.round((counts.draft / total) * 100),
      reviewPct: Math.round((counts.inReview / total) * 100),
      approvedPct: Math.round((counts.approved / total) * 100),
    };
  }, [counts]);

  const filteredBriefs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return briefs.filter((brief) => {
      if (statusFilter !== "All" && brief.status !== statusFilter) {
        return false;
      }

      if (!query) return true;

      return (
        brief.title.toLowerCase().includes(query) ||
        brief.client_name.toLowerCase().includes(query) ||
        brief.category.toLowerCase().includes(query)
      );
    });
  }, [briefs, searchQuery, statusFilter]);

  const selectedBrief = useMemo(
    () => briefs.find((b) => b.id === selectedBriefId) ?? null,
    [briefs, selectedBriefId]
  );

  async function handleLoadSampleBriefs() {
    if (isLoadingSamples) return;
    setActionError(null);
    setSampleFeedback(null);
    setIsLoadingSamples(true);

    try {
      const response = await fetch("/api/briefs/samples", {
        method: "POST",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        briefs?: Record<string, unknown>[];
        error?: string;
      };

      if (!response.ok || !Array.isArray(payload.briefs)) {
        setActionError(
          payload.error ?? "Unable to load sample briefs. Please try again."
        );
        return;
      }

      const created = payload.briefs.map((row) => normalizeBriefRow(row));
      setPrependedBriefs((prev) => {
        const createdIds = new Set(created.map((item) => item.id));
        return [...created, ...prev.filter((item) => !createdIds.has(item.id))];
      });
      setSampleFeedback(`Added ${created.length} sample SaaS & agency briefs`);
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Network error while loading sample briefs."
      );
    } finally {
      setIsLoadingSamples(false);
    }
  }

  async function handleStatusChange(
    briefId: string,
    nextStatus: BriefStatus
  ): Promise<boolean> {
    const previousOverride = statusOverrides[briefId];
    setActionError(null);

    // Optimistic update for instant UI sync across drawer, table, and KPI cards
    setStatusOverrides((prev) => ({ ...prev, [briefId]: nextStatus }));

    try {
      const response = await fetch(`/api/briefs/${encodeURIComponent(briefId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        brief?: Record<string, unknown>;
        error?: string;
      };

      if (!response.ok) {
        setStatusOverrides((prev) => {
          const next = { ...prev };
          if (previousOverride) {
            next[briefId] = previousOverride;
          } else {
            delete next[briefId];
          }
          return next;
        });
        setActionError(payload.error ?? "Failed to update brief status.");
        return false;
      }

      if (payload.brief) {
        const updatedBrief = normalizeBriefRow(payload.brief);
        setPrependedBriefs((prev) =>
          prev.some((item) => item.id === briefId)
            ? prev.map((item) => (item.id === briefId ? updatedBrief : item))
            : prev
        );
      }

      router.refresh();
      return true;
    } catch (err) {
      setStatusOverrides((prev) => {
        const next = { ...prev };
        if (previousOverride) {
          next[briefId] = previousOverride;
        } else {
          delete next[briefId];
        }
        return next;
      });
      setActionError(
        err instanceof Error ? err.message : "Failed to update brief status."
      );
      return false;
    }
  }

  async function handleDeleteBrief(briefId: string): Promise<boolean> {
    const wasSelected = selectedBriefId === briefId;
    setActionError(null);
    setDeletingRowId(briefId);
    setDeletedIds((prev) => ({ ...prev, [briefId]: true }));

    if (wasSelected) {
      setSelectedBriefId(null);
    }

    try {
      const response = await fetch(`/api/briefs/${encodeURIComponent(briefId)}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setDeletedIds((prev) => {
          const next = { ...prev };
          delete next[briefId];
          return next;
        });
        if (wasSelected) {
          setSelectedBriefId(briefId);
        }
        setActionError(payload.error ?? "Failed to delete brief.");
        return false;
      }

      setPrependedBriefs((prev) => prev.filter((item) => item.id !== briefId));
      router.refresh();
      return true;
    } catch (err) {
      setDeletedIds((prev) => {
        const next = { ...prev };
        delete next[briefId];
        return next;
      });
      if (wasSelected) {
        setSelectedBriefId(briefId);
      }
      setActionError(
        err instanceof Error ? err.message : "Failed to delete brief."
      );
      return false;
    } finally {
      setDeletingRowId(null);
    }
  }

  const metricCards = [
    {
      label: "Total Briefs",
      value: String(counts.total),
      hint: "Active workspace briefs",
      icon: FileText,
      iconWrap: "bg-indigo-500/15 text-accent-hover border-indigo-500/25",
    },
    {
      label: "Approved Briefs",
      value: String(counts.approved),
      hint: "Signed off & ready",
      icon: CheckCircle2,
      iconWrap: "bg-emerald-500/15 text-approved border-emerald-500/25",
    },
    {
      label: "In Review",
      value: String(counts.inReview),
      hint: "Awaiting sign-off",
      icon: Clock3,
      iconWrap: "bg-amber-500/15 text-review border-amber-500/25",
    },
    {
      label: "Est. Hours Saved",
      value: formatHoursSaved(counts.total),
      hint: "2.5 hrs saved per brief",
      icon: Timer,
      iconWrap: "bg-violet-500/15 text-accent-violet border-violet-500/25",
    },
  ] as const;

  function getFilterCount(filter: StatusFilter): number {
    if (filter === "All") return counts.total;
    if (filter === "Approved") return counts.approved;
    if (filter === "In Review") return counts.inReview;
    return counts.draft;
  }

  return (
    <div className="space-y-6">
      {/* Workspace Hero Header */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0D111A]/90 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_85%_at_10%_-15%,rgba(99,102,241,0.16),transparent_65%)]"
        />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                AI Brief Studio
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Gemini AI Connected
              </span>
            </div>

            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-muted">
              Turn rough client ideas into structured scopes, deliverables &amp;
              timelines in seconds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleLoadSampleBriefs}
              disabled={isLoadingSamples}
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs sm:text-sm font-medium text-foreground/90 transition-colors hover:border-white/[0.16] hover:bg-white/[0.07] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {isLoadingSamples ? (
                <Loader2 className="h-4 w-4 animate-spin text-accent-hover" />
              ) : (
                <Layers className="h-4 w-4 text-accent-hover" />
              )}
              <span>
                {isLoadingSamples ? "Loading Samples..." : "Load Sample Briefs"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openNewBriefModal()}
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_0_24px_-4px_rgba(99,102,241,0.65)] ring-1 ring-white/15 transition-all hover:brightness-110 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>New AI Brief</span>
            </button>
          </div>
        </div>
      </section>

      {sampleFeedback ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{sampleFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setSampleFeedback(null)}
            aria-label="Dismiss sample notification"
            className="text-emerald-300/70 hover:text-emerald-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {workspaceError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{workspaceError}</span>
        </div>
      ) : null}

      {/* Summary Metric Cards */}
      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        {metricCards.map(({ label, value, hint, icon: Icon, iconWrap }) => (
          <div
            key={label}
            className="rounded-2xl bg-[#0D111A]/90 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-muted truncate">
                {label}
              </span>
              <span
                className={`flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border ${iconWrap}`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
            </div>

            <div className="space-y-1">
              <p className="font-display text-xl sm:text-[1.75rem] font-semibold tracking-tight text-foreground tabular-nums">
                {value}
              </p>
              <p className="font-mono text-[10px] sm:text-[11px] text-subtle truncate">
                {hint}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Brief Pipeline Breakdown Bar */}
      <section
        aria-label="Brief pipeline breakdown"
        className="rounded-2xl bg-[#0D111A]/90 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-xs sm:text-sm font-semibold text-foreground">
              Brief Pipeline Breakdown
            </h3>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-muted">
              {counts.total} total
            </span>
          </div>
          <span className="font-mono text-[11px] text-muted">
            {counts.total > 0
              ? `${pipeline.approvedPct}% execution-ready`
              : "No active briefs yet"}
          </span>
        </div>

        {/* Segmented Progress Bar */}
        <div
          className="flex h-2.5 w-full overflow-hidden rounded-full border border-white/[0.06] bg-white/[0.04] p-0.5 gap-0.5"
          role="img"
          aria-label={`Pipeline breakdown: ${counts.draft} Draft, ${counts.inReview} In Review, ${counts.approved} Approved`}
        >
          {counts.total > 0 ? (
            <>
              {counts.draft > 0 ? (
                <div
                  style={{ width: `${(counts.draft / counts.total) * 100}%` }}
                  className="h-full rounded-full bg-slate-400 transition-all duration-300"
                />
              ) : null}
              {counts.inReview > 0 ? (
                <div
                  style={{
                    width: `${(counts.inReview / counts.total) * 100}%`,
                  }}
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                />
              ) : null}
              {counts.approved > 0 ? (
                <div
                  style={{
                    width: `${(counts.approved / counts.total) * 100}%`,
                  }}
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                />
              ) : null}
            </>
          ) : (
            <div className="h-full w-full rounded-full bg-white/[0.04]" />
          )}
        </div>

        {/* Interactive Pipeline Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          {(
            [
              {
                status: "Draft",
                count: counts.draft,
                pct: pipeline.draftPct,
                dot: "bg-slate-400",
                text: "text-slate-300",
              },
              {
                status: "In Review",
                count: counts.inReview,
                pct: pipeline.reviewPct,
                dot: "bg-amber-400",
                text: "text-amber-300",
              },
              {
                status: "Approved",
                count: counts.approved,
                pct: pipeline.approvedPct,
                dot: "bg-emerald-400",
                text: "text-emerald-300",
              },
            ] as const
          ).map((item) => {
            const isSelected = statusFilter === item.status;
            return (
              <button
                key={item.status}
                type="button"
                onClick={() =>
                  setStatusFilter(isSelected ? "All" : item.status)
                }
                className={`inline-flex items-center gap-2 rounded-lg px-2 py-1 -ml-2 transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-white/[0.07] text-foreground"
                    : "hover:bg-white/[0.04]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${item.dot}`}
                  aria-hidden="true"
                />
                <span className={`font-medium ${item.text}`}>
                  {item.status}
                </span>
                <span className="font-mono text-[11px] text-subtle">
                  {item.count} ({item.pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Briefs Workspace Card */}
      <section className="rounded-2xl bg-[#0D111A]/90 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-hidden">
        {/* Quick-Start Template Pills */}
        <div className="flex flex-col gap-2.5 border-b border-white/[0.08] bg-white/[0.015] px-4 py-3 sm:px-5 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-subtle shrink-0">
            Quick-Start Templates
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_START_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => openNewBriefModal(template.prefill)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs font-medium text-foreground/90 transition-all hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-indigo-200 cursor-pointer"
              >
                <span>{template.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Toolbar: Search + Status Filter Pills */}
        <div className="flex flex-col gap-3 border-b border-white/[0.08] p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search briefs by title, client, or category..."
              aria-label="Search briefs by title, client, or category"
              className="w-full rounded-xl border border-white/[0.08] bg-input pl-9 pr-8 py-2 text-xs sm:text-sm text-foreground placeholder:text-subtle transition-colors focus:border-accent focus-visible:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-subtle hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter briefs by status"
            className="flex flex-wrap items-center gap-1.5"
          >
            {STATUS_FILTER_PILLS.map((pill) => {
              const isActive = statusFilter === pill;
              const pillCount = getFilterCount(pill);

              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => setStatusFilter(pill)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "border-accent/45 bg-accent/15 text-foreground"
                      : "border-white/[0.08] bg-input text-muted hover:border-border-strong hover:text-foreground"
                  }`}
                >
                  <span>{pill}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      isActive ? "text-accent-hover" : "text-subtle"
                    }`}
                  >
                    {pillCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State vs Data Views */}
        {briefs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center space-y-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/30 bg-gradient-to-br from-accent/20 to-accent-violet/20 text-accent-hover shadow-lg shadow-accent/10">
              <Sparkles className="h-5 w-5" />
            </div>

            <div className="space-y-1.5 max-w-md">
              <h2 className="font-display text-base sm:text-lg font-semibold text-foreground">
                No briefs yet — generate your first AI project brief in seconds
              </h2>
              <p className="text-xs sm:text-sm text-muted">
                Turn raw client notes into a structured executive summary,
                deliverables list, and timeline — or load sample briefs to
                explore the studio right away.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleLoadSampleBriefs}
                disabled={isLoadingSamples}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs sm:text-sm font-medium text-foreground hover:bg-white/[0.07] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isLoadingSamples ? (
                  <Loader2 className="h-4 w-4 animate-spin text-accent-hover" />
                ) : (
                  <Layers className="h-4 w-4 text-accent-hover" />
                )}
                <span>Load Sample Briefs</span>
              </button>

              <button
                type="button"
                onClick={() => openNewBriefModal()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-4 py-2.5 text-xs sm:text-sm font-medium text-white shadow-[0_0_24px_-4px_rgba(99,102,241,0.6)] transition-all hover:brightness-110 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>New AI Brief</span>
              </button>
            </div>
          </div>
        ) : filteredBriefs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center space-y-3">
            <p className="font-display text-sm font-semibold text-foreground">
              No briefs match your current filters
            </p>
            <p className="text-xs text-muted">
              Try adjusting your search query or switching the status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("All");
              }}
              className="mt-1 rounded-xl border border-white/[0.08] bg-input px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-border-strong transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.02] font-mono text-[11px] uppercase tracking-wider text-subtle">
                    <th className="py-3 pl-5 pr-3 font-medium">
                      Project Title &amp; Client
                    </th>
                    <th className="px-3 py-3 font-medium">Category</th>
                    <th className="px-3 py-3 font-medium">Deliverables</th>
                    <th className="px-3 py-3 font-medium">Timeline</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Created</th>
                    <th className="py-3 pl-3 pr-5 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredBriefs.map((brief) => {
                    const isRowDeleting = deletingRowId === brief.id;
                    const clientInitial = getClientInitial(brief.client_name);
                    const avatarTone = getClientAvatarTone(brief.client_name);

                    return (
                      <tr
                        key={brief.id}
                        onClick={() => setSelectedBriefId(brief.id)}
                        className="group transition-colors hover:bg-white/[0.03] cursor-pointer"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <span
                              aria-hidden="true"
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-display text-xs font-semibold ${avatarTone}`}
                            >
                              {clientInitial}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <p className="truncate font-medium text-foreground group-hover:text-accent-hover transition-colors">
                                {brief.title}
                              </p>
                              <p className="truncate text-xs text-muted">
                                {brief.client_name}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                            {brief.category}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                            <ListChecks className="h-3.5 w-3.5 text-subtle" />
                            <span>
                              {formatDeliverablesCount(
                                brief.deliverables.length
                              )}
                            </span>
                          </span>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap font-mono text-xs text-muted">
                          {brief.timeline}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <StatusBadge status={brief.status} />
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap font-mono text-xs text-subtle">
                          {formatBriefDate(brief.created_at)}
                        </td>

                        <td
                          className="py-3.5 pl-3 pr-5 whitespace-nowrap text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedBriefId(brief.id)}
                              aria-label={`View ${brief.title}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-muted hover:border-white/[0.16] hover:bg-white/[0.07] hover:text-foreground transition-colors cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>

                            <button
                              type="button"
                              disabled={isRowDeleting}
                              onClick={() => handleDeleteBrief(brief.id)}
                              aria-label={`Delete ${brief.title}`}
                              className="inline-flex items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-subtle hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {isRowDeleting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Native Mobile Card List */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filteredBriefs.map((brief) => {
                const isRowDeleting = deletingRowId === brief.id;
                const clientInitial = getClientInitial(brief.client_name);
                const avatarTone = getClientAvatarTone(brief.client_name);

                return (
                  <article
                    key={brief.id}
                    onClick={() => setSelectedBriefId(brief.id)}
                    className="p-4 space-y-3 transition-colors active:bg-white/[0.03] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-display text-xs font-semibold ${avatarTone}`}
                        >
                          {clientInitial}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <h3 className="text-sm font-medium text-foreground leading-snug break-words">
                            {brief.title}
                          </h3>
                          <p className="truncate text-xs text-muted">
                            {brief.client_name}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <StatusBadge status={brief.status} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        {brief.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-muted">
                        <Clock3 className="h-3 w-3 text-subtle" />
                        {brief.timeline}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-muted">
                        <ListChecks className="h-3 w-3 text-subtle" />
                        {formatDeliverablesCount(brief.deliverables.length)}
                      </span>
                      <span className="ml-auto font-mono text-[10px] text-subtle">
                        {formatBriefDate(brief.created_at)}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-2 pt-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedBriefId(brief.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-foreground hover:border-white/[0.16] hover:bg-white/[0.07] transition-colors cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-accent-hover" />
                        <span>View Brief</span>
                      </button>

                      <button
                        type="button"
                        disabled={isRowDeleting}
                        onClick={() => handleDeleteBrief(brief.id)}
                        aria-label={`Delete ${brief.title}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-muted hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {isRowDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Slide-over Detail Drawer */}
      <BriefDetailDrawer
        brief={selectedBrief}
        onClose={() => setSelectedBriefId(null)}
        onStatusChange={handleStatusChange}
        onDelete={handleDeleteBrief}
      />
    </div>
  );
}
