"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import type { BriefTemplatePrefill } from "@/components/dashboard/DashboardContext";
import {
  BRIEF_CATEGORIES,
  BRIEF_TONES,
  normalizeBriefRow,
  type Brief,
  type BriefAiModel,
} from "@/types/database";

interface NewBriefModalProps {
  isOpen: boolean;
  initialValues?: BriefTemplatePrefill | null;
  onClose: () => void;
  onCreated: (brief: Brief, aiModel?: BriefAiModel) => void;
}

const SAMPLE_PROJECT: BriefTemplatePrefill = {
  title: "PulseFlow AI Workspace Redesign",
  clientName: "PulseFlow Labs",
  category: "SaaS MVP",
  tone: "Executive & Crisp",
  goal: "Reduce B2B customer onboarding time by 45% through an AI-guided setup workspace, interactive checklist templates, and real-time team collaboration.",
};

const FIELD_CLASS =
  "w-full rounded-xl border border-white/[0.08] bg-input px-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle transition-colors focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-60";

function NewBriefDialogContent({
  initialValues,
  onClose,
  onCreated,
}: {
  initialValues: BriefTemplatePrefill | null;
  onClose: () => void;
  onCreated: (brief: Brief, aiModel?: BriefAiModel) => void;
}) {
  const [title, setTitle] = useState(initialValues?.title ?? "");
  const [clientName, setClientName] = useState(initialValues?.clientName ?? "");
  const [category, setCategory] = useState<string>(
    initialValues?.category ?? BRIEF_CATEGORIES[0]
  );
  const [tone, setTone] = useState<string>(
    initialValues?.tone ?? BRIEF_TONES[0]
  );
  const [goal, setGoal] = useState(initialValues?.goal ?? "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isGenerating) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isGenerating, onClose]);

  function handleFillSample() {
    setTitle(SAMPLE_PROJECT.title);
    setClientName(SAMPLE_PROJECT.clientName);
    setCategory(SAMPLE_PROJECT.category);
    setTone(SAMPLE_PROJECT.tone);
    setGoal(SAMPLE_PROJECT.goal);
    setErrorMessage(null);
  }

  function handleClose() {
    if (isGenerating) return;
    setErrorMessage(null);
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!title.trim() || !clientName.trim() || !goal.trim()) {
      setErrorMessage(
        "Please provide a project title, client/brand name, and project goal."
      );
      return;
    }

    setIsGenerating(true);

    try {
      const response = await fetch("/api/briefs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          clientName: clientName.trim(),
          category,
          tone,
          goal: goal.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        brief?: Record<string, unknown>;
        aiModel?: BriefAiModel;
        error?: string;
      };

      if (!response.ok || !payload.brief) {
        setErrorMessage(
          payload.error ?? "Unable to generate brief. Please try again."
        );
        return;
      }

      const createdBrief = normalizeBriefRow(payload.brief);
      onCreated(createdBrief, payload.aiModel);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error while synthesizing brief."
      );
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2.5 sm:p-6">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={handleClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        aria-hidden="true"
      />

      {/* Modal Card */}
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-brief-modal-heading"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="relative z-10 flex max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2.5rem)] w-full max-w-xl flex-col rounded-2xl border border-white/[0.08] bg-[#0D111A]/95 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04),0_24px_64px_-12px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Ambient subtle top gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.22),transparent)]"
        />

        {/* Header */}
        <div className="relative flex flex-col gap-3 border-b border-white/[0.08] px-4 py-4 sm:px-6 sm:py-5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-violet text-white shadow-md shadow-accent/25 ring-1 ring-white/15">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="new-brief-modal-heading"
                  className="font-display text-base sm:text-lg font-semibold tracking-tight text-foreground"
                >
                  Generate AI Project Brief
                </h2>
                <p className="text-xs text-muted line-clamp-2">
                  Describe the project idea and let BriefMind synthesize a
                  structured brief.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleFillSample}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-medium text-indigo-300 hover:border-indigo-500/50 hover:bg-indigo-500/20 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Wand2 className="h-3 w-3" />
                <span>Fill Sample Project</span>
              </button>

              <button
                type="button"
                disabled={isGenerating}
                onClick={handleClose}
                aria-label="Close modal"
                className="rounded-lg border border-white/[0.08] bg-input p-1.5 text-muted hover:border-border-strong hover:text-foreground transition-colors disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={handleFillSample}
            className="inline-flex sm:hidden self-start items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-medium text-indigo-300 hover:border-indigo-500/50 hover:bg-indigo-500/20 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Wand2 className="h-3 w-3" />
            <span>Fill Sample Project</span>
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="relative overflow-y-auto p-4 sm:p-6 space-y-4"
        >
          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="brief-title"
                className="block text-xs font-medium text-foreground/90"
              >
                Project Title
              </label>
              <input
                id="brief-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q4 Enterprise Launch"
                disabled={isGenerating}
                className={FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="brief-client"
                className="block text-xs font-medium text-foreground/90"
              >
                Client / Brand Name
              </label>
              <input
                id="brief-client"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Acme Robotics"
                disabled={isGenerating}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="brief-category"
                className="block text-xs font-medium text-foreground/90"
              >
                Category
              </label>
              <select
                id="brief-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isGenerating}
                className={FIELD_CLASS}
              >
                {BRIEF_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="brief-tone"
                className="block text-xs font-medium text-foreground/90"
              >
                Tone
              </label>
              <select
                id="brief-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                disabled={isGenerating}
                className={FIELD_CLASS}
              >
                {BRIEF_TONES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="brief-goal"
              className="block text-xs font-medium text-foreground/90"
            >
              Project Goal
            </label>
            <textarea
              id="brief-goal"
              rows={4}
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Describe what success looks like, target audience, or key problem to solve..."
              disabled={isGenerating}
              className={`${FIELD_CLASS} resize-none leading-relaxed`}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleClose}
              className="w-full sm:w-auto rounded-xl border border-white/[0.08] bg-input px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-muted hover:border-border-strong hover:text-foreground transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-5 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-white shadow-[0_0_20px_-4px_rgba(99,102,241,0.55)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating with Gemini AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Brief</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default function NewBriefModal({
  isOpen,
  initialValues = null,
  onClose,
  onCreated,
}: NewBriefModalProps) {
  return (
    <AnimatePresence>
      {isOpen ? (
        <NewBriefDialogContent
          key={initialValues?.title ?? "blank-brief"}
          initialValues={initialValues}
          onClose={onClose}
          onCreated={onCreated}
        />
      ) : null}
    </AnimatePresence>
  );
}
