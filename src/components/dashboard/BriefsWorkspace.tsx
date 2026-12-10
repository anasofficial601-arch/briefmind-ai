"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Eye,
  FileText,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";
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

function formatHoursSaved(totalBriefs: number): string {
  const hours = totalBriefs * 2.5;
  return Number.isInteger(hours) ? `${hours} hrs` : `${hours.toFixed(1)} hrs`;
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

  const filteredBriefs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return briefs.filter((brief) => {
      if (statusFilter !== "All" && brief.status !== statusFilter) {
        return false;
      }

      if (!query) return true;

      return (
        brief.title.toLowerCase().includes(query) ||
        brief.client_name.toLowerCase().includes(query)
      );
    });
  }, [briefs, searchQuery, statusFilter]);

  const selectedBrief = useMemo(
    () => briefs.find((b) => b.id === selectedBriefId) ?? null,
    [briefs, selectedBriefId]
  );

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
      hint: "Signed off & execution-ready",
      icon: CheckCircle2,
      iconWrap: "bg-emerald-500/15 text-approved border-emerald-500/25",
    },
    {
      label: "In Review",
      value: String(counts.inReview),
      hint: "Awaiting stakeholder sign-off",
      icon: Clock3,
      iconWrap: "bg-amber-500/15 text-review border-amber-500/25",
    },
    {
      label: "Est. Hours Saved",
      value: formatHoursSaved(counts.total),
      hint: "2.5 hrs saved per AI brief",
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
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metricCards.map(({ label, value, hint, icon: Icon, iconWrap }) => (
          <div
            key={label}
            className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-muted">{label}</span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${iconWrap}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>

            <div className="space-y-1">
              <p className="font-display text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-foreground tabular-nums">
                {value}
              </p>
              <p className="font-mono text-[11px] text-subtle">{hint}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Briefs Table Card */}
      <section className="surface-card rounded-2xl overflow-hidden">
        {/* Toolbar: Search + Status Filter Pills */}
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search briefs by title or client..."
              aria-label="Search briefs by title or client"
              className="w-full rounded-xl border border-border bg-input pl-9 pr-8 py-2 text-xs sm:text-sm text-foreground placeholder:text-subtle transition-colors focus:border-accent focus-visible:outline-none"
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
                      : "border-border bg-input text-muted hover:border-border-strong hover:text-foreground"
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

        {/* Empty State vs Data Table */}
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
                deliverables list, and timeline ready for review.
              </p>
            </div>

            <button
              type="button"
              onClick={openNewBriefModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-accent/25 transition-all hover:brightness-110 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New AI Brief</span>
            </button>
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
              className="mt-1 rounded-xl border border-border bg-input px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-border-strong transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-input/70 font-mono text-[11px] uppercase tracking-wider text-subtle">
                  <th className="py-3 pl-5 pr-3 font-medium">
                    Project Title &amp; Client
                  </th>
                  <th className="px-3 py-3 font-medium">Category</th>
                  <th className="px-3 py-3 font-medium">Timeline</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filteredBriefs.map((brief) => {
                  const isRowDeleting = deletingRowId === brief.id;

                  return (
                    <tr
                      key={brief.id}
                      onClick={() => setSelectedBriefId(brief.id)}
                      className="group transition-colors hover:bg-surface-hover/75 cursor-pointer"
                    >
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="min-w-[180px] space-y-0.5">
                          <p className="font-medium text-foreground group-hover:text-accent-hover transition-colors">
                            {brief.title}
                          </p>
                          <p className="text-xs text-muted">
                            {brief.client_name}
                          </p>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-border bg-input px-2 py-0.5 font-mono text-[11px] text-muted">
                          {brief.category}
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
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-muted hover:border-border-strong hover:text-foreground transition-colors cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">View</span>
                          </button>

                          <button
                            type="button"
                            disabled={isRowDeleting}
                            onClick={() => handleDeleteBrief(brief.id)}
                            aria-label={`Delete ${brief.title}`}
                            className="inline-flex items-center justify-center rounded-lg border border-border bg-input p-1.5 text-subtle hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-300 transition-colors disabled:opacity-50 cursor-pointer"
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
