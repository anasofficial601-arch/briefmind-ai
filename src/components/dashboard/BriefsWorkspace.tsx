"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  Layers,
  Layout,
  ListChecks,
  Loader2,
  Plus,
  Search,
  Timer,
  Trash2,
  Workflow,
  X,
  type LucideIcon,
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
  icon: LucideIcon;
  prefill: BriefTemplatePrefill;
}

const QUICK_START_TEMPLATES: readonly QuickStartTemplate[] = [
  {
    id: "saas-mvp",
    label: "SaaS MVP Brief",
    icon: Layers,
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
    label: "AI Agent Workflow",
    icon: Workflow,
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
    label: "Landing Page Redesign",
    icon: Layout,
    prefill: {
      title: "Enterprise Product Launch Redesign",
      clientName: "Luminary Cloud",
      category: "Landing Page",
      tone: "Bold & Conversion-Focused",
      goal: "Elevate brand positioning with a high-contrast product showcase, interactive ROI calculator, and frictionless demo booking flow to lift conversions by 30%.",
    },
  },
] as const;

function getClientInitial(clientName: string): string {
  const trimmed = clientName.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "B";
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
  const searchParams = useSearchParams();
  const {
    openNewBriefModal,
    registerBriefCreatedHandler,
    registerOpenBriefHandler,
  } = useDashboard();
  const handledUrlActionRef = useRef<string | null>(null);

  const [prependedBriefs, setPrependedBriefs] = useState<Brief[]>([]);
  const [briefOverrides, setBriefOverrides] = useState<Record<string, Brief>>(
    {}
  );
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
    return registerOpenBriefHandler((briefId) => {
      setSelectedBriefId(briefId);
    });
  }, [registerOpenBriefHandler]);

  const briefQueryParam = searchParams.get("brief");
  const newQueryParam = searchParams.get("new");

  useEffect(() => {
    const hasBriefParam = Boolean(briefQueryParam);
    const hasNewParam = newQueryParam === "1";

    if (!hasBriefParam && !hasNewParam) {
      handledUrlActionRef.current = null;
      return;
    }

    const actionKey = hasBriefParam ? `brief:${briefQueryParam}` : "new:1";
    if (handledUrlActionRef.current === actionKey) {
      return;
    }
    handledUrlActionRef.current = actionKey;

    if (hasBriefParam && briefQueryParam) {
      const exists = initialBriefs.some((b) => b.id === briefQueryParam);
      if (exists) {
        queueMicrotask(() => {
          setSelectedBriefId(briefQueryParam);
        });
      }
      router.replace("/dashboard", { scroll: false });
      return;
    }

    if (hasNewParam) {
      queueMicrotask(() => {
        openNewBriefModal();
      });
      router.replace("/dashboard", { scroll: false });
    }
  }, [
    briefQueryParam,
    newQueryParam,
    initialBriefs,
    openNewBriefModal,
    router,
  ]);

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

      const resolved = briefOverrides[brief.id] ?? brief;
      const overrideStatus = statusOverrides[brief.id];
      combined.push(
        overrideStatus ? { ...resolved, status: overrideStatus } : resolved
      );
    }

    return combined;
  }, [prependedBriefs, initialBriefs, briefOverrides, statusOverrides, deletedIds]);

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
      setSampleFeedback(
        `Added ${created.length} sample briefs (Approved, In Review, and Draft)`
      );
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
    },
    {
      label: "Approved",
      value: String(counts.approved),
      hint: "Signed off & ready",
      icon: CheckCircle2,
    },
    {
      label: "In Review",
      value: String(counts.inReview),
      hint: "Awaiting sign-off",
      icon: Clock3,
    },
    {
      label: "Est. Hours Saved",
      value: formatHoursSaved(counts.total),
      hint: "2.5 hrs per structured brief",
      icon: Timer,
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
      {/* Workspace Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E4E4E7] pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#09090B]">
              Client Briefs
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] font-medium text-[#52525B]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-600"
                aria-hidden="true"
              />
              Gemini 3.5
            </span>
          </div>

          <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-[#52525B]">
            Turn rough client ideas into structured scopes, deliverables, and
            timelines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadSampleBriefs}
            disabled={isLoadingSamples}
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-[#09090B] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#F4F4F5] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {isLoadingSamples ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#52525B]" />
            ) : (
              <Layers className="h-3.5 w-3.5 text-[#52525B]" strokeWidth={1.75} />
            )}
            <span>
              {isLoadingSamples ? "Loading samples..." : "Load sample briefs"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openNewBriefModal()}
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md bg-[#18181B] px-3.5 py-2 text-xs sm:text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-colors hover:bg-[#27272A] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span>New brief</span>
          </button>
        </div>
      </section>

      {sampleFeedback ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
            <span>{sampleFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setSampleFeedback(null)}
            aria-label="Dismiss sample notification"
            className="text-emerald-700/70 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      ) : null}

      {workspaceError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" strokeWidth={1.75} />
          <span>{workspaceError}</span>
        </div>
      ) : null}

      {/* Summary Metric Cards */}
      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        {metricCards.map(({ label, value, hint, icon: Icon }) => (
          <div
            key={label}
            className="rounded-lg border border-[#E4E4E7] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between gap-3 sm:gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-[#52525B] truncate">
                {label}
              </span>
              <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]">
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.75} />
              </span>
            </div>

            <div className="space-y-1">
              <p className="font-display text-xl sm:text-[1.75rem] font-semibold tracking-tight text-[#09090B] tabular-nums">
                {value}
              </p>
              <p className="font-mono text-[10px] sm:text-[11px] text-[#71717A] truncate">
                {hint}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Brief Pipeline Breakdown Bar */}
      <section
        aria-label="Brief pipeline breakdown"
        className="rounded-lg border border-[#E4E4E7] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xs sm:text-sm font-semibold text-[#09090B]">
              Brief Pipeline
            </h2>
            <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              {counts.total} total
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
            {counts.total > 0
              ? `${pipeline.approvedPct}% approved`
              : "No active briefs yet"}
          </span>
        </div>

        {/* Segmented Progress Bar */}
        <div
          className="flex h-2 w-full overflow-hidden rounded-full border border-[#E4E4E7] bg-[#F4F4F5] gap-0.5 p-0.5"
          role="img"
          aria-label={`Pipeline breakdown: ${counts.draft} Draft, ${counts.inReview} In Review, ${counts.approved} Approved`}
        >
          {counts.total > 0 ? (
            <>
              {counts.draft > 0 ? (
                <div
                  style={{ width: `${(counts.draft / counts.total) * 100}%` }}
                  className="h-full rounded-full bg-zinc-400 transition-all duration-300"
                />
              ) : null}
              {counts.inReview > 0 ? (
                <div
                  style={{
                    width: `${(counts.inReview / counts.total) * 100}%`,
                  }}
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                />
              ) : null}
              {counts.approved > 0 ? (
                <div
                  style={{
                    width: `${(counts.approved / counts.total) * 100}%`,
                  }}
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                />
              ) : null}
            </>
          ) : (
            <div className="h-full w-full rounded-full bg-zinc-200/70" />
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
                dot: "bg-zinc-500",
                text: "text-[#09090B]",
              },
              {
                status: "In Review",
                count: counts.inReview,
                pct: pipeline.reviewPct,
                dot: "bg-amber-500",
                text: "text-[#09090B]",
              },
              {
                status: "Approved",
                count: counts.approved,
                pct: pipeline.approvedPct,
                dot: "bg-emerald-600",
                text: "text-[#09090B]",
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
                className={`inline-flex items-center gap-2 rounded-md px-2 py-1 -ml-2 transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#F4F4F5] text-[#09090B]"
                    : "hover:bg-[#FAFAFA]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${item.dot}`}
                  aria-hidden="true"
                />
                <span className={`font-medium ${item.text}`}>
                  {item.status}
                </span>
                <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                  {item.count} ({item.pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Briefs Data Card */}
      <section className="rounded-lg border border-[#E4E4E7] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        {/* Subtle Template Bar */}
        <div className="flex flex-col gap-2.5 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3 sm:px-5 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A] shrink-0">
            Templates
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_START_TEMPLATES.map((template) => {
              const Icon = template.icon;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => openNewBriefModal(template.prefill)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] transition-colors hover:border-[#D4D4D8] hover:bg-[#F4F4F5] cursor-pointer"
                >
                  <Icon
                    className="h-3.5 w-3.5 text-[#52525B]"
                    strokeWidth={1.75}
                  />
                  <span>{template.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Toolbar: Search + Status Filter Pills */}
        <div className="flex flex-col gap-3 border-b border-[#E4E4E7] p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search briefs by title, client, or category..."
              aria-label="Search briefs by title, client, or category"
              className="w-full rounded-md border border-[#E4E4E7] bg-white pl-9 pr-8 py-1.5 text-xs sm:text-sm text-[#09090B] placeholder:text-[#71717A] transition-colors focus:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#09090B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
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
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#18181B] bg-[#18181B] text-white"
                      : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                  }`}
                >
                  <span>{pill}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isActive ? "text-zinc-300" : "text-[#71717A]"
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
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]">
              <FileText className="h-5 w-5" strokeWidth={1.75} />
            </div>

            <div className="space-y-1.5 max-w-md">
              <h3 className="font-display text-base sm:text-lg font-semibold text-[#09090B]">
                No client briefs yet
              </h3>
              <p className="text-xs sm:text-sm text-[#52525B]">
                Turn raw client notes into a structured executive summary,
                deliverables list, and timeline — or load sample briefs to
                explore the workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleLoadSampleBriefs}
                disabled={isLoadingSamples}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isLoadingSamples ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#52525B]" />
                ) : (
                  <Layers className="h-4 w-4 text-[#52525B]" strokeWidth={1.75} />
                )}
                <span>Load sample briefs</span>
              </button>

              <button
                type="button"
                onClick={() => openNewBriefModal()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] cursor-pointer"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                <span>New brief</span>
              </button>
            </div>
          </div>
        ) : filteredBriefs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center space-y-3">
            <p className="font-display text-sm font-semibold text-[#09090B]">
              No briefs match your current filters
            </p>
            <p className="text-xs text-[#52525B]">
              Try adjusting your search query or switching the status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("All");
              }}
              className="mt-1 rounded-md border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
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
                  <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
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
                <tbody className="divide-y divide-[#F4F4F5] text-sm">
                  {filteredBriefs.map((brief) => {
                    const isRowDeleting = deletingRowId === brief.id;
                    const clientInitial = getClientInitial(brief.client_name);

                    return (
                      <tr
                        key={brief.id}
                        onClick={() => setSelectedBriefId(brief.id)}
                        className="group transition-colors hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3 min-w-[210px]">
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] font-display text-xs font-semibold text-[#09090B]"
                            >
                              {clientInitial}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <p className="truncate font-medium text-[#09090B] group-hover:text-[#2563EB] transition-colors">
                                {brief.title}
                              </p>
                              <p className="truncate text-xs text-[#52525B]">
                                {brief.client_name}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#52525B]">
                            {brief.category}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#52525B] tabular-nums">
                            <ListChecks
                              className="h-3.5 w-3.5 text-[#71717A]"
                              strokeWidth={1.75}
                            />
                            <span>
                              {formatDeliverablesCount(
                                brief.deliverables.length
                              )}
                            </span>
                          </span>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap font-mono text-xs text-[#52525B] tabular-nums">
                          {brief.timeline}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <StatusBadge status={brief.status} />
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap font-mono text-xs text-[#71717A] tabular-nums">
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
                              className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                            >
                              <Eye
                                className="h-3.5 w-3.5 text-[#52525B]"
                                strokeWidth={1.75}
                              />
                              <span>View</span>
                            </button>

                            <button
                              type="button"
                              disabled={isRowDeleting}
                              onClick={() => handleDeleteBrief(brief.id)}
                              aria-label={`Delete ${brief.title}`}
                              className="inline-flex items-center justify-center rounded-md border border-[#E4E4E7] bg-white p-1.5 text-[#71717A] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              {isRowDeleting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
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
            <div className="md:hidden divide-y divide-[#F4F4F5]">
              {filteredBriefs.map((brief) => {
                const isRowDeleting = deletingRowId === brief.id;
                const clientInitial = getClientInitial(brief.client_name);

                return (
                  <article
                    key={brief.id}
                    onClick={() => setSelectedBriefId(brief.id)}
                    className="p-4 space-y-3 bg-white transition-colors active:bg-[#FAFAFA] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          aria-hidden="true"
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] font-display text-xs font-semibold text-[#09090B]"
                        >
                          {clientInitial}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <h3 className="text-sm font-medium text-[#09090B] leading-snug break-words">
                            {brief.title}
                          </h3>
                          <p className="truncate text-xs text-[#52525B]">
                            {brief.client_name}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <StatusBadge status={brief.status} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#52525B]">
                        {brief.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
                        <Clock3 className="h-3 w-3 text-[#71717A]" strokeWidth={1.75} />
                        {brief.timeline}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
                        <ListChecks className="h-3 w-3 text-[#71717A]" strokeWidth={1.75} />
                        {formatDeliverablesCount(brief.deliverables.length)}
                      </span>
                      <span className="ml-auto font-mono text-[10px] text-[#71717A] tabular-nums">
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
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#52525B]" strokeWidth={1.75} />
                        <span>View brief</span>
                      </button>

                      <button
                        type="button"
                        disabled={isRowDeleting}
                        onClick={() => handleDeleteBrief(brief.id)}
                        aria-label={`Delete ${brief.title}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#52525B] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {isRowDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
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
        onBriefUpdated={(updatedBrief) => {
          setBriefOverrides((prev) => ({
            ...prev,
            [updatedBrief.id]: updatedBrief,
          }));
          setStatusOverrides((prev) => {
            if (!prev[updatedBrief.id]) return prev;
            const next = { ...prev };
            delete next[updatedBrief.id];
            return next;
          });
          setPrependedBriefs((prev) =>
            prev.some((item) => item.id === updatedBrief.id)
              ? prev.map((item) =>
                  item.id === updatedBrief.id ? updatedBrief : item
                )
              : prev
          );
          router.refresh();
        }}
        onDelete={handleDeleteBrief}
      />
    </div>
  );
}
