"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";
import type { Workspace } from "@/types/database";

interface SettingsWorkspacesCardProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
}

function getWorkspaceInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "W";
}

/** Manage, rename, switch, create, and delete user workspaces in Settings. */
export function SettingsWorkspacesCard({
  workspaces,
  activeWorkspaceId,
}: SettingsWorkspacesCardProps) {
  const router = useRouter();
  const { openCreateWorkspaceModal } = useDashboard();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function startEdit(workspace: Workspace) {
    setErrorMessage(null);
    setEditingId(workspace.id);
    setEditingName(workspace.name);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingName("");
    setErrorMessage(null);
  }

  async function handleRenameSubmit(
    event: FormEvent<HTMLFormElement>,
    workspaceId: string
  ) {
    event.preventDefault();
    const trimmed = editingName.trim();
    if (!trimmed) {
      setErrorMessage("Workspace name cannot be empty.");
      return;
    }

    setErrorMessage(null);
    setBusyId(workspaceId);

    try {
      const response = await fetch(
        `/api/workspaces/${encodeURIComponent(workspaceId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmed }),
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed to rename workspace.");
        return;
      }

      setEditingId(null);
      setEditingName("");
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to rename workspace."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleSwitch(workspaceId: string) {
    if (workspaceId === activeWorkspaceId || busyId) return;
    setErrorMessage(null);
    setBusyId(workspaceId);

    try {
      const response = await fetch("/api/workspaces/active", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed to switch workspace.");
        return;
      }

      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to switch workspace."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(workspaceId: string) {
    if (workspaces.length <= 1 || busyId) return;
    setErrorMessage(null);
    setBusyId(workspaceId);

    try {
      const response = await fetch(
        `/api/workspaces/${encodeURIComponent(workspaceId)}`,
        { method: "DELETE" }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed to delete workspace.");
        return;
      }

      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete workspace."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 sm:p-8 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex flex-col gap-3 border-b border-[#E4E4E7] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#09090B]">
            Workspaces
          </h2>
          <p className="text-xs sm:text-sm text-[#52525B]">
            Isolate client briefs, pipelines, and deliverables across dedicated
            workspaces.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateWorkspaceModal}
          className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto rounded-md bg-[#18181B] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27272A] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>New workspace</span>
        </button>
      </div>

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

      <ul className="divide-y divide-[#F4F4F5] rounded-lg border border-[#E4E4E7] bg-white">
        {workspaces.map((workspace) => {
          const isActive = workspace.id === activeWorkspaceId;
          const isEditing = editingId === workspace.id;
          const isRowBusy = busyId === workspace.id;
          const isLastWorkspace = workspaces.length <= 1;

          return (
            <li
              key={workspace.id}
              className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
            >
              {isEditing ? (
                <form
                  onSubmit={(e) => handleRenameSubmit(e, workspace.id)}
                  className="flex flex-1 items-center gap-2 min-w-0"
                >
                  <input
                    type="text"
                    value={editingName}
                    maxLength={50}
                    autoFocus
                    disabled={isRowBusy}
                    onChange={(e) => setEditingName(e.target.value)}
                    aria-label="Workspace name"
                    className="flex-1 min-w-0 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs sm:text-sm text-[#09090B] focus:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20"
                  />
                  <button
                    type="submit"
                    disabled={isRowBusy}
                    className="inline-flex items-center gap-1 rounded-md bg-[#18181B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
                  >
                    {isRowBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={cancelEdit}
                    aria-label="Cancel rename"
                    className="rounded-md border border-[#E4E4E7] bg-white p-1.5 text-[#52525B] hover:bg-[#F4F4F5] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </form>
              ) : (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] font-display text-xs font-semibold text-[#09090B]">
                      {getWorkspaceInitial(workspace.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-[#09090B]">
                          {workspace.name}
                        </p>
                        {isActive ? (
                          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                            Active
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isActive ? (
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => handleSwitch(workspace.id)}
                        className="rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {isRowBusy ? "Switching..." : "Switch"}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => startEdit(workspace)}
                      aria-label={`Rename ${workspace.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" strokeWidth={1.75} />
                      <span>Rename</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLastWorkspace || Boolean(busyId)}
                      onClick={() => handleDelete(workspace.id)}
                      title={
                        isLastWorkspace
                          ? "At least one workspace is required"
                          : `Delete ${workspace.name}`
                      }
                      aria-label={`Delete ${workspace.name}`}
                      className="inline-flex items-center justify-center rounded-md border border-[#E4E4E7] bg-white p-1.5 text-[#71717A] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isRowBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
