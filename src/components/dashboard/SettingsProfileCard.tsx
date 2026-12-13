"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import type { Profile } from "@/types/database";

interface SettingsProfileCardProps {
  profileId: string;
  initialFullName: string | null;
  initialWorkspaceName: string | null;
  userEmail: string;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-border bg-input pl-9 pr-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle transition-colors focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-60";

/** Editable personal & workspace profile form with read-only email display. */
export function SettingsProfileCard({
  profileId,
  initialFullName,
  initialWorkspaceName,
  userEmail,
}: SettingsProfileCardProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState(initialFullName ?? "");
  const [workspaceName, setWorkspaceName] = useState(
    initialWorkspaceName ?? "Personal Workspace"
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!profileSaved) return;
    const timer = window.setTimeout(() => setProfileSaved(false), 3200);
    return () => window.clearTimeout(timer);
  }, [profileSaved]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileSaved(false);

    const trimmedWorkspace = workspaceName.trim();
    if (!trimmedWorkspace) {
      setProfileError("Workspace Name cannot be empty.");
      return;
    }

    setIsSavingProfile(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          workspace_name: trimmedWorkspace,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        profile?: Profile;
        error?: string;
      };

      if (!response.ok || !payload.profile) {
        setProfileError(
          payload.error ?? "Failed to update workspace profile."
        );
        return;
      }

      setFullName(payload.profile.full_name ?? "");
      setWorkspaceName(payload.profile.workspace_name ?? trimmedWorkspace);
      setProfileSaved(true);
      router.refresh();
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to save changes."
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-8 space-y-6">
      <div className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
            Workspace &amp; Account Profile
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Update your personal display name and active workspace label.
          </p>
        </div>

        {profileSaved ? (
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-approved"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Saved!
          </span>
        ) : null}
      </div>

      {profileError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{profileError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSaveProfile} className="space-y-5 max-w-2xl">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-full-name"
              className="block text-xs font-medium text-foreground/90"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                id="settings-full-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setProfileSaved(false);
                }}
                placeholder="Maya Lin"
                disabled={isSavingProfile}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-workspace-name"
              className="block text-xs font-medium text-foreground/90"
            >
              Workspace Name
            </label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <input
                id="settings-workspace-name"
                type="text"
                required
                value={workspaceName}
                onChange={(e) => {
                  setWorkspaceName(e.target.value);
                  setProfileSaved(false);
                }}
                placeholder="Northstar Creative"
                disabled={isSavingProfile}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>

        {/* Read-only Email Badge */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-foreground/90">
            Account Email
          </span>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-input/80 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Mail className="h-4 w-4 shrink-0 text-subtle" />
              <span className="truncate font-mono text-xs sm:text-sm text-foreground/90">
                {userEmail || "No email on file"}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-approved">
              <ShieldCheck className="h-3 w-3" />
              Read-only
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-border pt-5">
          <p className="min-w-0 flex-1 font-mono text-[11px] text-subtle truncate">
            ID: {profileId}
          </p>

          <button
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-4 py-2.5 text-xs sm:text-sm font-medium text-white shadow-lg shadow-accent/25 transition-all hover:brightness-110 disabled:opacity-65 cursor-pointer"
          >
            {isSavingProfile ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save Changes</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
