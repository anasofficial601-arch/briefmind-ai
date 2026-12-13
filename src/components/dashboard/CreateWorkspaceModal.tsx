"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Building2, Loader2, X } from "lucide-react";
import { normalizeWorkspaceRow, type Workspace } from "@/types/database";

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (workspace: Workspace) => void;
}

function CreateWorkspaceDialogContent({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (workspace: Workspace) => void;
}) {
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose]);

  function handleClose() {
    if (isSubmitting) return;
    setErrorMessage(null);
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage("Please enter a workspace name.");
      return;
    }

    if (trimmed.length > 50) {
      setErrorMessage("Workspace name must be 50 characters or fewer.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        workspace?: Record<string, unknown>;
        error?: string;
      };

      if (!response.ok || !payload.workspace) {
        setErrorMessage(
          payload.error ?? "Unable to create workspace. Please try again."
        );
        return;
      }

      const workspace = normalizeWorkspaceRow(payload.workspace);
      onCreated(workspace);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error while creating workspace."
      );
    } finally {
      setIsSubmitting(false);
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
        className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {/* Modal Card */}
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-workspace-heading"
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="relative z-10 flex w-full max-w-md flex-col rounded-lg border border-[#E4E4E7] bg-white shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E4E7] px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]">
              <Building2 className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2
                id="create-workspace-heading"
                className="font-display text-base font-semibold tracking-tight text-[#09090B]"
              >
                Create workspace
              </h2>
              <p className="text-xs text-[#52525B]">
                Separate client briefs, pipelines, and deliverables cleanly.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-md border border-[#E4E4E7] bg-white p-1.5 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-rose-600 mt-0.5"
                strokeWidth={1.75}
              />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="new-workspace-name"
              className="flex items-center justify-between text-xs font-medium text-[#09090B]"
            >
              <span>Workspace Name</span>
              <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                {name.trim().length}/50
              </span>
            </label>
            <input
              id="new-workspace-name"
              type="text"
              required
              maxLength={50}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Client Studio"
              disabled={isSubmitting}
              className="w-full rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-sm text-[#09090B] placeholder:text-[#71717A] transition-colors focus:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20 disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-[#E4E4E7] pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="w-full sm:w-auto rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-[#18181B] px-5 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create workspace</span>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default function CreateWorkspaceModal({
  isOpen,
  onClose,
  onCreated,
}: CreateWorkspaceModalProps) {
  return (
    <AnimatePresence>
      {isOpen ? (
        <CreateWorkspaceDialogContent
          key="create-workspace-dialog"
          onClose={onClose}
          onCreated={onCreated}
        />
      ) : null}
    </AnimatePresence>
  );
}
