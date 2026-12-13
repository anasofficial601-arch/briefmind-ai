"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Briefcase,
  Calendar,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  Loader2,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import StatusBadge from "@/components/dashboard/StatusBadge";
import {
  BRIEF_STATUS_OPTIONS,
  formatBriefDate,
} from "@/components/dashboard/briefStatus";
import type { Brief, BriefStatus } from "@/types/database";

interface BriefDetailDrawerProps {
  brief: Brief | null;
  onClose: () => void;
  onStatusChange: (briefId: string, status: BriefStatus) => Promise<boolean>;
  onDelete: (briefId: string) => Promise<boolean>;
}

interface BriefDrawerPanelProps {
  brief: Brief;
  onClose: () => void;
  onStatusChange: (briefId: string, status: BriefStatus) => Promise<boolean>;
  onDelete: (briefId: string) => Promise<boolean>;
}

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
  onDelete,
}: BriefDrawerPanelProps) {
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!copiedMarkdown) return;
    const timer = window.setTimeout(() => setCopiedMarkdown(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedMarkdown]);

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

  function toggleDeliverable(index: number) {
    setCheckedItems((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  }

  const reviewedCount = brief.deliverables.reduce(
    (acc, _, index) => (checkedItems[index] ? acc + 1 : acc),
    0
  );

  return (
    <motion.aside
      role="dialog"
      aria-modal="true"
      aria-labelledby="brief-drawer-title"
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 360, damping: 36 }}
      className="relative z-10 flex h-full w-full sm:max-w-xl flex-col border-l border-white/[0.08] bg-[#0D111A] shadow-2xl"
    >
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-white/[0.08] bg-[#0D111A]/95 backdrop-blur-md px-4 py-4 sm:px-6 sm:py-5 shrink-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="rounded-md border border-white/[0.08] bg-input px-2 py-0.5 font-mono text-[11px] text-accent-hover">
              {brief.category}
            </span>
            <span className="text-subtle">·</span>
            <span className="font-mono text-[11px] text-subtle">
              Created {formatBriefDate(brief.created_at)}
            </span>
          </div>
          <h2
            id="brief-drawer-title"
            className="font-display text-base sm:text-xl font-semibold tracking-tight text-foreground break-words"
          >
            {brief.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close brief details"
          className="shrink-0 rounded-lg border border-white/[0.08] bg-input p-1.5 text-muted hover:border-border-strong hover:text-foreground transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 space-y-6">
        {actionError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {/* Inline Status Bar & Metadata Grid */}
        <div className="rounded-xl border border-white/[0.08] bg-input p-4 space-y-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div className="space-y-0.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                Workflow Status
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <StatusBadge status={brief.status} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isSavingStatus ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-hover" />
              ) : null}
              <label htmlFor="drawer-status-select" className="sr-only">
                Change brief status
              </label>
              <div className="relative">
                <select
                  id="drawer-status-select"
                  value={brief.status}
                  disabled={isSavingStatus || isDeleting}
                  onChange={(e) =>
                    handleStatusSelect(e.target.value as BriefStatus)
                  }
                  className="appearance-none rounded-xl border border-white/[0.08] bg-[#0D111A] pl-3 pr-8 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong focus:border-accent focus-visible:outline-none disabled:opacity-60 cursor-pointer"
                >
                  {BRIEF_STATUS_OPTIONS.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-subtle">
                <Briefcase className="h-3 w-3 shrink-0" />
                Client
              </span>
              <p className="font-medium text-foreground truncate">
                {brief.client_name}
              </p>
            </div>

            <div className="space-y-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-subtle">
                <Tag className="h-3 w-3 shrink-0" />
                Category
              </span>
              <p className="font-medium text-foreground truncate">
                {brief.category}
              </p>
            </div>

            <div className="space-y-1 col-span-2 sm:col-span-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-subtle">
                <Clock3 className="h-3 w-3 shrink-0" />
                Timeline
              </span>
              <p className="font-medium text-foreground truncate">
                {brief.timeline}
              </p>
            </div>

            {brief.tone ? (
              <div className="space-y-1 col-span-2 sm:col-span-3 pt-2 border-t border-white/[0.06]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                  Tone
                </span>
                <p className="text-xs text-foreground/90">{brief.tone}</p>
              </div>
            ) : null}

            {brief.goal ? (
              <div className="space-y-1 col-span-2 sm:col-span-3 pt-2 border-t border-white/[0.06]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                  Project Goal
                </span>
                <p className="text-xs leading-relaxed text-muted">
                  {brief.goal}
                </p>
              </div>
            ) : null}

            {brief.budget ? (
              <div className="space-y-1 col-span-2 sm:col-span-3 pt-2 border-t border-white/[0.06]">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-subtle">
                  <Calendar className="h-3 w-3" />
                  Estimated Budget
                </span>
                <p className="font-mono text-xs text-foreground">
                  {brief.budget}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Executive Summary */}
        <section className="space-y-2.5">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-subtle">
            Executive Summary
          </h3>
          <div className="rounded-xl border border-white/[0.08] bg-input p-4">
            <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
              {brief.executive_summary}
            </p>
          </div>
        </section>

        {/* Numbered Deliverables Checklist */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] uppercase tracking-wider text-subtle">
              Deliverables Checklist
            </h3>
            {brief.deliverables.length > 0 ? (
              <span className="rounded-full border border-white/[0.08] bg-input px-2.5 py-0.5 font-mono text-[11px] text-muted">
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
                      className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        isChecked
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-white/[0.08] bg-input hover:border-white/[0.15]"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isChecked
                            ? "border-approved bg-approved text-canvas"
                            : "border-white/20 bg-[#0D111A] text-transparent"
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>

                      <span className="font-mono text-xs text-subtle pt-0.5 shrink-0">
                        {orderLabel}
                      </span>

                      <span
                        className={`flex-1 text-sm leading-relaxed ${
                          isChecked
                            ? "text-muted line-through"
                            : "text-foreground/90"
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
            <div className="rounded-xl border border-dashed border-white/[0.08] bg-input/60 p-4 text-xs text-muted">
              No deliverables listed for this brief yet.
            </div>
          )}
        </section>
      </div>

      {/* Sticky Footer Actions */}
      <div className="sticky bottom-0 z-10 border-t border-white/[0.08] bg-[#0D111A]/95 backdrop-blur-md px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
        {confirmingDelete ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <p className="text-xs text-rose-200">
              Permanently delete this brief?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmingDelete(false)}
                className="flex-1 sm:flex-initial rounded-xl border border-white/[0.08] bg-input px-3 py-2 sm:py-1.5 text-xs font-medium text-muted hover:text-foreground transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3.5 py-2 sm:py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/30 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>{isDeleting ? "Deleting..." : "Confirm Delete"}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/20 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Brief</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  copiedMarkdown
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-indigo-500/35 bg-indigo-500/15 text-indigo-200 hover:border-indigo-400/50 hover:bg-indigo-500/25"
                }`}
              >
                {copiedMarkdown ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied Markdown</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Brief as Markdown</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/[0.08] bg-input px-4 py-2 text-xs font-medium text-foreground hover:border-border-strong transition-colors cursor-pointer"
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
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            aria-hidden="true"
          />

          <BriefDrawerPanel
            key={brief.id}
            brief={brief}
            onClose={onClose}
            onStatusChange={onStatusChange}
            onDelete={onDelete}
          />
        </div>
      ) : null}
    </AnimatePresence>
  );
}
