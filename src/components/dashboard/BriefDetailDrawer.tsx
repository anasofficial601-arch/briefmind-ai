"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  Cpu,
  FileText,
  GitBranch,
  HelpCircle,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import StatusBadge from "@/components/dashboard/StatusBadge";
import {
  BRIEF_STATUS_OPTIONS,
  formatBriefDate,
} from "@/components/dashboard/briefStatus";
import {
  normalizeBriefRow,
  type Brief,
  type BriefStatus,
} from "@/types/database";

interface BriefDetailDrawerProps {
  brief: Brief | null;
  onClose: () => void;
  onStatusChange: (briefId: string, status: BriefStatus) => Promise<boolean>;
  onBriefUpdated: (brief: Brief) => void;
  onDelete: (briefId: string) => Promise<boolean>;
}

interface BriefDrawerPanelProps {
  brief: Brief;
  onClose: () => void;
  onStatusChange: (briefId: string, status: BriefStatus) => Promise<boolean>;
  onBriefUpdated: (brief: Brief) => void;
  onDelete: (briefId: string) => Promise<boolean>;
}

type DrawerTab = "scope" | "roadmap" | "email" | "advisor";

interface RefinePreset {
  label: string;
  instruction: string;
}

const REFINE_PRESETS: readonly RefinePreset[] = [
  {
    label: "Lean 2-Week MVP",
    instruction:
      "Condense this into a lean 2-week MVP scope focused strictly on launch-critical deliverables and update the timeline to 2 Weeks.",
  },
  {
    label: "Add Technical Stack",
    instruction:
      "Incorporate concrete modern technical stack architecture, Postgres/RLS data modeling, and API verification into the summary and deliverables.",
  },
  {
    label: "Executive Proposal Tone",
    instruction:
      "Elevate the executive summary and deliverables into crisp, C-suite-ready proposal language focused on measurable ROI and sign-off clarity.",
  },
] as const;

function formatBriefAsMarkdown(brief: Brief): string {
  const lines = [
    `# ${brief.title}`,
    "",
    `- **Client:** ${brief.client_name}`,
    `- **Category:** ${brief.category}`,
    `- **Timeline:** ${brief.timeline}`,
    `- **Status:** ${brief.status}`,
  ];

  if (brief.tone) {
    lines.push(`- **Tone:** ${brief.tone}`);
  }
  if (brief.budget) {
    lines.push(`- **Estimated Budget:** ${brief.budget}`);
  }
  lines.push(`- **Created:** ${formatBriefDate(brief.created_at)}`);

  if (brief.goal) {
    lines.push("", "## Project Goal", "", brief.goal);
  }

  lines.push("", "## Executive Summary", "", brief.executive_summary);

  if (brief.deliverables.length > 0) {
    lines.push("", "## Deliverables", "");
    brief.deliverables.forEach((deliverable, idx) => {
      lines.push(`${idx + 1}. ${deliverable}`);
    });
  }

  return lines.join("\n");
}

function BriefDrawerPanel({
  brief,
  onClose,
  onStatusChange,
  onBriefUpdated,
  onDelete,
}: BriefDrawerPanelProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>("scope");
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [checkedQuestions, setCheckedQuestions] = useState<
    Record<number, boolean>
  >({});

  const [refineInstruction, setRefineInstruction] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [refineSuccess, setRefineSuccess] = useState(false);

  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false);
  const [isGeneratingProposal, setIsGeneratingProposal] = useState(false);
  const [isGeneratingModelAdvisor, setIsGeneratingModelAdvisor] =
    useState(false);

  useEffect(() => {
    if (!copiedMarkdown) return;
    const timer = window.setTimeout(() => setCopiedMarkdown(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedMarkdown]);

  useEffect(() => {
    if (!copiedEmail) return;
    const timer = window.setTimeout(() => setCopiedEmail(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedEmail]);

  useEffect(() => {
    if (!refineSuccess) return;
    const timer = window.setTimeout(() => setRefineSuccess(false), 3000);
    return () => window.clearTimeout(timer);
  }, [refineSuccess]);

  async function handleCopyMarkdown() {
    setActionError(null);
    try {
      const markdown = formatBriefAsMarkdown(brief);
      await navigator.clipboard.writeText(markdown);
      setCopiedMarkdown(true);
    } catch {
      setActionError("Unable to copy to clipboard. Please copy manually.");
    }
  }

  async function handleCopyEmail() {
    if (!brief.ai_artifacts?.proposal) return;
    setActionError(null);
    const { subject, body } = brief.ai_artifacts.proposal;
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopiedEmail(true);
    } catch {
      setActionError("Unable to copy email to clipboard.");
    }
  }

  async function handleStatusSelect(nextStatus: BriefStatus) {
    if (nextStatus === brief.status) return;
    setActionError(null);
    setIsSavingStatus(true);
    try {
      const ok = await onStatusChange(brief.id, nextStatus);
      if (!ok) {
        setActionError("Could not save the updated status. Please try again.");
      }
    } finally {
      setIsSavingStatus(false);
    }
  }

  async function handleConfirmDelete() {
    setActionError(null);
    setIsDeleting(true);
    try {
      const ok = await onDelete(brief.id);
      if (ok) {
        onClose();
      } else {
        setActionError("Failed to delete this brief. Please try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  }

  async function runCopilotAction(
    action: "refine" | "roadmap" | "proposal",
    instruction?: string
  ) {
    setActionError(null);

    if (action === "refine") {
      setIsRefining(true);
      setRefineSuccess(false);
    } else if (action === "roadmap") {
      setIsGeneratingRoadmap(true);
    } else {
      setIsGeneratingProposal(true);
    }

    try {
      const response = await fetch(
        `/api/briefs/${encodeURIComponent(brief.id)}/ai`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            ...(instruction ? { instruction } : {}),
          }),
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        brief?: Record<string, unknown>;
        error?: string;
      };

      if (!response.ok || !payload.brief) {
        setActionError(
          payload.error ?? "AI co-pilot request failed. Please try again."
        );
        return;
      }

      const updated = normalizeBriefRow(payload.brief);
      onBriefUpdated(updated);

      if (action === "refine") {
        setRefineInstruction("");
        setRefineSuccess(true);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Network error during AI request."
      );
    } finally {
      if (action === "refine") setIsRefining(false);
      else if (action === "roadmap") setIsGeneratingRoadmap(false);
      else setIsGeneratingProposal(false);
    }
  }

  async function handleRecommendModels() {
    if (isBusy) return;
    setActionError(null);
    setIsGeneratingModelAdvisor(true);

    try {
      const response = await fetch(
        `/api/briefs/${encodeURIComponent(brief.id)}/recommend-models`,
        {
          method: "POST",
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        brief?: Record<string, unknown>;
        error?: string;
      };

      if (!response.ok || !payload.brief) {
        setActionError(
          payload.error ??
            "Model and stack advisor failed. Please try again."
        );
        return;
      }

      const updated = normalizeBriefRow(payload.brief);
      onBriefUpdated(updated);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Network error during model advisor request."
      );
    } finally {
      setIsGeneratingModelAdvisor(false);
    }
  }

  async function handleRefineSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = refineInstruction.trim();
    if (!trimmed || isRefining) return;
    await runCopilotAction("refine", trimmed);
  }

  function toggleDeliverable(index: number) {
    setCheckedItems((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  }

  function toggleQuestion(index: number) {
    setCheckedQuestions((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  }

  const reviewedCount = brief.deliverables.reduce(
    (acc, _, index) => (checkedItems[index] ? acc + 1 : acc),
    0
  );

  const roadmap = brief.ai_artifacts?.roadmap;
  const proposal = brief.ai_artifacts?.proposal;
  const modelRecommendation = brief.ai_artifacts?.model_recommendation;
  const isBusy =
    isSavingStatus ||
    isDeleting ||
    isRefining ||
    isGeneratingRoadmap ||
    isGeneratingProposal ||
    isGeneratingModelAdvisor;

  return (
    <motion.aside
      role="dialog"
      aria-modal="true"
      aria-labelledby="brief-drawer-title"
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 360, damping: 36 }}
      className="relative z-10 flex h-full w-full sm:max-w-xl flex-col border-l border-[#E4E4E7] bg-white shadow-2xl"
    >
      {/* Sticky Header + 3-Tab Segmented Control */}
      <div className="sticky top-0 z-10 border-b border-[#E4E4E7] bg-white/95 backdrop-blur-sm px-4 py-4 sm:px-6 sm:pt-5 sm:pb-4 space-y-4 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
              <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] text-[#09090B]">
                {brief.category}
              </span>
              <span className="text-[#D4D4D8]">·</span>
              <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                Created {formatBriefDate(brief.created_at)}
              </span>
            </div>
            <h2
              id="brief-drawer-title"
              className="font-display text-base sm:text-xl font-semibold tracking-tight text-[#09090B] break-words"
            >
              {brief.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close brief details"
            className="shrink-0 rounded-md border border-[#E4E4E7] bg-white p-1.5 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* 4-Tab Segmented Control */}
        <div
          role="tablist"
          aria-label="Brief workspace sections"
          className="grid grid-cols-4 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] p-1"
        >
          {(
            [
              { id: "scope", label: "Scope", shortLabel: "Scope", icon: FileText },
              {
                id: "roadmap",
                label: "Roadmap & Risks",
                shortLabel: "Roadmap",
                icon: GitBranch,
              },
              {
                id: "email",
                label: "Client Email",
                shortLabel: "Email",
                icon: Mail,
              },
              {
                id: "advisor",
                label: "AI Stack",
                shortLabel: "AI Stack",
                icon: Cpu,
              },
            ] as const
          ).map(({ id, label, shortLabel, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(id)}
                className={`relative flex items-center justify-center gap-1.5 rounded-[5px] px-1.5 sm:px-2 py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "bg-white text-[#09090B] border border-[#E4E4E7] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                    : "text-[#52525B] hover:text-[#09090B] border border-transparent"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? "text-[#09090B]" : "text-[#71717A]"
                  }`}
                  strokeWidth={1.75}
                />
                <span className="hidden sm:inline truncate">{label}</span>
                <span className="sm:hidden truncate">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 space-y-6 bg-[#FAFAFA]">
        {actionError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            <AlertCircle
              className="h-4 w-4 shrink-0 text-rose-600 mt-0.5"
              strokeWidth={1.75}
            />
            <span>{actionError}</span>
          </div>
        ) : null}

        {activeTab === "scope" ? (
          <>
            {/* Inline Status Bar & Metadata Grid */}
            <div className="rounded-lg border border-[#E4E4E7] bg-white p-4 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-3.5">
                <div className="space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    Workflow Status
                  </p>
                  <StatusBadge status={brief.status} />
                </div>

                <div className="flex items-center gap-2">
                  {isSavingStatus ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#52525B]" />
                  ) : null}
                  <label htmlFor="drawer-status-select" className="sr-only">
                    Change brief status
                  </label>
                  <div className="relative">
                    <select
                      id="drawer-status-select"
                      value={brief.status}
                      disabled={isBusy}
                      onChange={(e) =>
                        handleStatusSelect(e.target.value as BriefStatus)
                      }
                      className="appearance-none rounded-md border border-[#E4E4E7] bg-white pl-3 pr-8 py-1.5 text-xs font-medium text-[#09090B] transition-colors hover:border-[#D4D4D8] focus:border-[#2563EB] focus-visible:outline-none disabled:opacity-60 cursor-pointer"
                    >
                      {BRIEF_STATUS_OPTIONS.map((statusOption) => (
                        <option key={statusOption} value={statusOption}>
                          {statusOption}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]"
                      strokeWidth={1.75}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    <Briefcase className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    Client
                  </span>
                  <p className="font-medium text-[#09090B] truncate">
                    {brief.client_name}
                  </p>
                </div>

                <div className="space-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    <Tag className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    Category
                  </span>
                  <p className="font-medium text-[#09090B] truncate">
                    {brief.category}
                  </p>
                </div>

                <div className="space-y-1 col-span-2 sm:col-span-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    <Clock3 className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    Timeline
                  </span>
                  <p className="font-medium text-[#09090B] truncate tabular-nums">
                    {brief.timeline}
                  </p>
                </div>

                {brief.tone ? (
                  <div className="space-y-1 col-span-2 sm:col-span-3 pt-2 border-t border-[#F4F4F5]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                      Tone
                    </span>
                    <p className="text-xs text-[#09090B]">{brief.tone}</p>
                  </div>
                ) : null}

                {brief.goal ? (
                  <div className="space-y-1 col-span-2 sm:col-span-3 pt-2 border-t border-[#F4F4F5]">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                      Project Goal
                    </span>
                    <p className="text-xs leading-relaxed text-[#52525B]">
                      {brief.goal}
                    </p>
                  </div>
                ) : null}

                {brief.budget ? (
                  <div className="space-y-1 col-span-2 sm:col-span-3 pt-2 border-t border-[#F4F4F5]">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                      <Calendar className="h-3 w-3" strokeWidth={1.75} />
                      Estimated Budget
                    </span>
                    <p className="font-mono text-xs text-[#09090B] tabular-nums">
                      {brief.budget}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Executive Summary */}
            <section className="space-y-2">
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
                Executive Summary
              </h3>
              <div className="rounded-lg border border-[#E4E4E7] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="text-sm leading-relaxed text-[#09090B] whitespace-pre-line">
                  {brief.executive_summary}
                </p>
              </div>
            </section>

            {/* Numbered Deliverables Checklist */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
                  Deliverables Checklist
                </h3>
                {brief.deliverables.length > 0 ? (
                  <span className="rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
                    {reviewedCount}/{brief.deliverables.length} reviewed
                  </span>
                ) : null}
              </div>

              {brief.deliverables.length > 0 ? (
                <ol className="space-y-2">
                  {brief.deliverables.map((deliverable, index) => {
                    const isChecked = Boolean(checkedItems[index]);
                    const orderLabel = String(index + 1).padStart(2, "0");

                    return (
                      <li key={`${brief.id}-del-${index}`}>
                        <button
                          type="button"
                          onClick={() => toggleDeliverable(index)}
                          aria-pressed={isChecked}
                          className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                            isChecked
                              ? "border-emerald-200 bg-emerald-50/70"
                              : "border-[#E4E4E7] bg-white hover:bg-[#FAFAFA]"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors ${
                              isChecked
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-[#D4D4D8] bg-white text-transparent"
                            }`}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>

                          <span className="font-mono text-xs text-[#71717A] pt-0.5 shrink-0 tabular-nums">
                            {orderLabel}
                          </span>

                          <span
                            className={`flex-1 text-sm leading-relaxed ${
                              isChecked
                                ? "text-[#71717A] line-through"
                                : "text-[#09090B]"
                            }`}
                          >
                            {deliverable}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <div className="rounded-lg border border-dashed border-[#E4E4E7] bg-white p-4 text-xs text-[#52525B]">
                  No deliverables listed for this brief yet.
                </div>
              )}
            </section>

            {/* Refine with AI Panel */}
            <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wand2
                    className="h-3.5 w-3.5 text-[#52525B]"
                    strokeWidth={1.75}
                  />
                  <h3 className="font-display text-xs sm:text-sm font-semibold text-[#09090B]">
                    Refine with AI
                  </h3>
                </div>
                {refineSuccess ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <Check className="h-3 w-3" strokeWidth={2} />
                    Scope updated
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {REFINE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setRefineInstruction(preset.instruction);
                      void runCopilotAction("refine", preset.instruction);
                    }}
                    className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#09090B] transition-colors hover:bg-[#F4F4F5] disabled:opacity-50 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleRefineSubmit}
                className="flex flex-col sm:flex-row gap-2"
              >
                <label htmlFor="refine-instruction-input" className="sr-only">
                  Refinement instruction
                </label>
                <input
                  id="refine-instruction-input"
                  type="text"
                  value={refineInstruction}
                  onChange={(e) => setRefineInstruction(e.target.value)}
                  disabled={isBusy}
                  placeholder="Ask AI to adjust scope, deliverables, or timeline..."
                  className="flex-1 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs sm:text-sm text-[#09090B] placeholder:text-[#71717A] transition-colors focus:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isBusy || !refineInstruction.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isRefining ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Refining...</span>
                    </>
                  ) : (
                    <span>Apply</span>
                  )}
                </button>
              </form>
            </section>
          </>
        ) : activeTab === "roadmap" ? (
          !roadmap ? (
            <section className="rounded-lg border border-[#E4E4E7] bg-white p-6 text-center space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]">
                <GitBranch className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="font-display text-sm sm:text-base font-semibold text-[#09090B]">
                  Execution Roadmap &amp; Risk Audit
                </h3>
                <p className="text-xs leading-relaxed text-[#52525B]">
                  Generate a 3-phase milestone schedule, key delivery risks with
                  mitigations, and kickoff discovery questions tailored to this
                  brief.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void runCopilotAction("roadmap")}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
              >
                {isGeneratingRoadmap ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating roadmap...</span>
                  </>
                ) : (
                  <span>Generate Execution Roadmap &amp; Risk Audit</span>
                )}
              </button>
            </section>
          ) : (
            <div className="space-y-6">
              {/* Roadmap Header + Regenerate */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#09090B]">
                    Execution Milestones
                  </h3>
                  <p className="text-xs text-[#52525B]">
                    3-phase delivery schedule grounded in scope &amp; timeline.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runCopilotAction("roadmap")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isGeneratingRoadmap ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw
                      className="h-3.5 w-3.5 text-[#52525B]"
                      strokeWidth={1.75}
                    />
                  )}
                  <span>
                    {isGeneratingRoadmap ? "Regenerating..." : "Regenerate"}
                  </span>
                </button>
              </div>

              {/* Vertical Milestone Timeline Cards */}
              <ol className="relative space-y-3 border-l border-[#E4E4E7] ml-2.5 pl-5">
                {roadmap.phases.map((phase, idx) => (
                  <li
                    key={`${brief.id}-phase-${idx}`}
                    className="relative rounded-lg border border-[#E4E4E7] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-[25px] top-4 flex h-2.5 w-2.5 rounded-full border-2 border-white bg-[#18181B] ring-1 ring-[#E4E4E7]"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-xs sm:text-sm font-semibold text-[#09090B]">
                        {phase.phase}
                      </h4>
                      <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
                        {phase.duration}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[#52525B]">
                      {phase.focus}
                    </p>

                    {phase.tasks.length > 0 ? (
                      <ul className="space-y-1.5 pt-1 border-t border-[#F4F4F5]">
                        {phase.tasks.map((task, taskIdx) => (
                          <li
                            key={`${brief.id}-phase-${idx}-task-${taskIdx}`}
                            className="flex items-start gap-2 text-xs text-[#09090B]"
                          >
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#71717A]" />
                            <span className="leading-relaxed">{task}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ol>

              {/* Risk & Mitigation 2-Column List */}
              {roadmap.risks.length > 0 ? (
                <section className="space-y-2.5">
                  <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
                    Risk &amp; Mitigation Audit
                  </h3>
                  <div className="space-y-2.5">
                    {roadmap.risks.map((item, idx) => (
                      <div
                        key={`${brief.id}-risk-${idx}`}
                        className="grid gap-3 sm:grid-cols-2 rounded-lg border border-[#E4E4E7] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                      >
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-700">
                            <AlertTriangle
                              className="h-3 w-3"
                              strokeWidth={1.75}
                            />
                            Risk
                          </span>
                          <p className="text-xs font-medium leading-relaxed text-[#09090B]">
                            {item.risk}
                          </p>
                        </div>

                        <div className="space-y-1 sm:border-l sm:border-[#F4F4F5] sm:pl-3">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-700">
                            <ShieldCheck
                              className="h-3 w-3"
                              strokeWidth={1.75}
                            />
                            Mitigation
                          </span>
                          <p className="text-xs leading-relaxed text-[#52525B]">
                            {item.mitigation}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Client Discovery Questions Checklist */}
              {roadmap.discovery_questions.length > 0 ? (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
                      Client Discovery Questions
                    </h3>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                      <HelpCircle className="h-3 w-3" strokeWidth={1.75} />
                      {roadmap.discovery_questions.length} questions
                    </span>
                  </div>

                  <ol className="space-y-2">
                    {roadmap.discovery_questions.map((question, idx) => {
                      const isChecked = Boolean(checkedQuestions[idx]);
                      const orderLabel = String(idx + 1).padStart(2, "0");
                      return (
                        <li key={`${brief.id}-q-${idx}`}>
                          <button
                            type="button"
                            onClick={() => toggleQuestion(idx)}
                            aria-pressed={isChecked}
                            className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                              isChecked
                                ? "border-emerald-200 bg-emerald-50/70"
                                : "border-[#E4E4E7] bg-white hover:bg-[#FAFAFA]"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-colors ${
                                isChecked
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-[#D4D4D8] bg-white text-transparent"
                              }`}
                            >
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>

                            <span className="font-mono text-xs text-[#71717A] pt-0.5 shrink-0 tabular-nums">
                              {orderLabel}
                            </span>

                            <span
                              className={`flex-1 text-xs sm:text-sm leading-relaxed ${
                                isChecked
                                  ? "text-[#71717A] line-through"
                                  : "text-[#09090B]"
                              }`}
                            >
                              {question}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ) : null}
            </div>
          )
        ) : activeTab === "email" ? (
          !proposal ? (
            <section className="rounded-lg border border-[#E4E4E7] bg-white p-6 text-center space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]">
                <Mail className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="font-display text-sm sm:text-base font-semibold text-[#09090B]">
                  Client Proposal Email
                </h3>
                <p className="text-xs leading-relaxed text-[#52525B]">
                  Draft a concise, high-trust proposal email summarizing the
                  project scope, deliverables, and timeline for{" "}
                  {brief.client_name}.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void runCopilotAction("proposal")}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
              >
                {isGeneratingProposal ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Drafting email...</span>
                  </>
                ) : (
                  <span>Draft Client Proposal Email</span>
                )}
              </button>
            </section>
          ) : (
            <section className="rounded-lg border border-[#E4E4E7] bg-white overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
                  Proposal Email Draft
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runCopilotAction("proposal")}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isGeneratingProposal ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw
                        className="h-3.5 w-3.5 text-[#52525B]"
                        strokeWidth={1.75}
                      />
                    )}
                    <span>
                      {isGeneratingProposal ? "Drafting..." : "Regenerate"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      copiedEmail
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "bg-[#18181B] text-white hover:bg-[#27272A]"
                    }`}
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="border-b border-[#E4E4E7] px-4 py-3 space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  Subject
                </span>
                <p className="text-sm font-semibold text-[#09090B]">
                  {proposal.subject}
                </p>
              </div>

              <div className="p-4">
                <p className="text-sm leading-relaxed text-[#09090B] whitespace-pre-line">
                  {proposal.body}
                </p>
              </div>
            </section>
          )
        ) : !modelRecommendation ? (
          <section className="rounded-lg border border-[#E4E4E7] bg-white p-6 text-center space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]">
              <Cpu className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div className="space-y-1.5 max-w-sm mx-auto">
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#09090B]">
                Model &amp; Stack Advisor
              </h3>
              <p className="text-xs leading-relaxed text-[#52525B]">
                Analyze this brief&apos;s category, goal, and deliverables to
                recommend the optimal AI model, low-cost MVP alternative, tech
                stack, and estimated monthly API spend.
              </p>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleRecommendModels()}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
            >
              {isGeneratingModelAdvisor ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing brief...</span>
                </>
              ) : (
                <>
                  <Cpu className="h-4 w-4" strokeWidth={1.75} />
                  <span>Suggest Best AI Models</span>
                </>
              )}
            </button>
          </section>
        ) : (
          <div className="space-y-5">
            {/* Advisor Header + Refresh */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#09090B]">
                  Model &amp; Stack Advisor
                </h3>
                <p className="text-xs text-[#52525B]">
                  Architecture recommendation grounded in brief scope and
                  deliverables.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleRecommendModels()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isGeneratingModelAdvisor ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw
                    className="h-3.5 w-3.5 text-[#52525B]"
                    strokeWidth={1.75}
                  />
                )}
                <span>
                  {isGeneratingModelAdvisor ? "Analyzing brief..." : "Refresh"}
                </span>
              </button>
            </div>

            {/* 2-Card Model Comparison */}
            <div className="grid gap-3 sm:grid-cols-2">
              <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                      Primary Model
                    </span>
                    <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                      Best Fit
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="font-display text-sm font-semibold text-[#09090B]">
                      {modelRecommendation.primary_model.name}
                    </h4>
                    <p className="font-mono text-[11px] text-[#71717A]">
                      {modelRecommendation.primary_model.provider}
                    </p>
                  </div>
                  <p className="text-xs leading-relaxed text-[#52525B]">
                    {modelRecommendation.primary_model.reason}
                  </p>
                </div>

                <div className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-2 space-y-0.5">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    Best For
                  </span>
                  <p className="text-xs font-medium text-[#09090B]">
                    {modelRecommendation.primary_model.best_for}
                  </p>
                </div>
              </section>

              <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                      MVP Alternative
                    </span>
                    <span className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] font-medium text-[#52525B]">
                      Low Cost
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="font-display text-sm font-semibold text-[#09090B]">
                      {modelRecommendation.budget_alternative.name}
                    </h4>
                    <p className="font-mono text-[11px] text-[#71717A]">
                      {modelRecommendation.budget_alternative.provider}
                    </p>
                  </div>
                </div>

                <div className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-2 space-y-0.5">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    Tradeoff
                  </span>
                  <p className="text-xs leading-relaxed text-[#52525B]">
                    {modelRecommendation.budget_alternative.tradeoff}
                  </p>
                </div>
              </section>
            </div>

            {/* Tech Stack, Estimated Cost & Architecture Note */}
            <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-mono text-[11px] uppercase tracking-wider text-[#71717A]">
                  Recommended Tech Stack
                </h4>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-1 font-mono text-[11px] font-medium text-[#09090B] tabular-nums">
                  <span className="text-[#71717A] font-normal">API Cost:</span>
                  <span>{modelRecommendation.estimated_monthly_cost}</span>
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {modelRecommendation.recommended_stack.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-1 font-mono text-[11px] text-[#09090B]"
                  >
                    {item}
                  </span>
                ))}
              </div>

              <div className="border-t border-[#F4F4F5] pt-3 space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  Architecture Note
                </span>
                <p className="text-xs leading-relaxed text-[#52525B]">
                  {modelRecommendation.architecture_note}
                </p>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Sticky Footer Actions */}
      <div className="sticky bottom-0 z-10 border-t border-[#E4E4E7] bg-white/95 backdrop-blur-sm px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
        {confirmingDelete ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <p className="text-xs font-medium text-rose-700">
              Permanently delete this brief?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmingDelete(false)}
                className="flex-1 sm:flex-initial rounded-md border border-[#E4E4E7] bg-white px-3 py-2 sm:py-1.5 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-600 px-3.5 py-2 sm:py-1.5 text-xs font-medium text-white hover:bg-rose-700 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                <span>{isDeleting ? "Deleting..." : "Confirm delete"}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Delete brief</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  copiedMarkdown
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "bg-[#18181B] text-white hover:bg-[#27272A]"
                }`}
              >
                {copiedMarkdown ? (
                  <>
                    <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Copied Markdown</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Copy Brief as Markdown</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.aside>
  );
}

export default function BriefDetailDrawer({
  brief,
  onClose,
  onStatusChange,
  onBriefUpdated,
  onDelete,
}: BriefDetailDrawerProps) {
  useEffect(() => {
    if (!brief) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [brief, onClose]);

  return (
    <AnimatePresence>
      {brief ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Subtle Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <BriefDrawerPanel
            key={brief.id}
            brief={brief}
            onClose={onClose}
            onStatusChange={onStatusChange}
            onBriefUpdated={onBriefUpdated}
            onDelete={onDelete}
          />
        </div>
      ) : null}
    </AnimatePresence>
  );
}
