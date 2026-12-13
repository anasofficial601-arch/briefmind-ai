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
  "w-full rounded-md border border-[#E4E4E7] bg-white pl-9 pr-3.5 py-2 text-sm text-[#09090B] placeholder:text-[#71717A] transition-colors focus:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/20 disabled:opacity-60";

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
    <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 sm:p-8 space-y-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex flex-col gap-2 border-b border-[#E4E4E7] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#09090B]">
            Workspace &amp; Account Profile
          </h2>
          <p className="text-xs sm:text-sm text-[#52525B]">
            Update your personal display name and active workspace label.
          </p>
        </div>

        {profileSaved ? (
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
          >
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            Saved
          </span>
        ) : null}
      </div>

      {profileError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" strokeWidth={1.75} />
          <span>{profileError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSaveProfile} className="space-y-5 max-w-2xl">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-full-name"
              className="block text-xs font-medium text-[#09090B]"
            >
              Full Name
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                strokeWidth={1.75}
              />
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
              className="block text-xs font-medium text-[#09090B]"
            >
              Workspace Name
            </label>
            <div className="relative">
              <Building2
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]"
                strokeWidth={1.75}
              />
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
          <span className="block text-xs font-medium text-[#09090B]">
            Account Email
          </span>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Mail className="h-4 w-4 shrink-0 text-[#71717A]" strokeWidth={1.75} />
              <span className="truncate font-mono text-xs sm:text-sm text-[#09090B]">
                {userEmail || "No email on file"}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#52525B]">
              <ShieldCheck className="h-3 w-3 text-emerald-600" strokeWidth={1.75} />
              Read-only
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#E4E4E7] pt-5">
          <p className="min-w-0 flex-1 font-mono text-[11px] text-[#71717A] truncate tabular-nums">
            ID: {profileId}
          </p>

          <button
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-md bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-65 cursor-pointer"
          >
            {isSavingProfile ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save changes</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
