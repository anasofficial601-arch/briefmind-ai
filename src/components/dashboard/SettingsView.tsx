"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, CreditCard, User, X } from "lucide-react";
import type { PlanTier, Profile, Workspace } from "@/types/database";
import { SettingsProfileCard } from "./SettingsProfileCard";
import { SettingsWorkspacesCard } from "./SettingsWorkspacesCard";
import { getPlanLabel, SettingsBillingSection } from "./SettingsBillingSection";

interface SettingsViewProps {
  initialProfile: Profile;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  userEmail: string;
  monthlyBriefCount: number;
  totalBriefCount: number;
}

type SettingsTab = "profile" | "billing";

/** Settings workspace switching between Workspace Profile and Billing & Plans. */
export default function SettingsView({
  initialProfile,
  workspaces,
  activeWorkspace,
  userEmail,
  monthlyBriefCount,
  totalBriefCount,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [currentPlan, setCurrentPlan] = useState<PlanTier>(
    initialProfile.plan
  );
  const [upgradeToast, setUpgradeToast] = useState<string | null>(null);

  useEffect(() => {
    if (!upgradeToast) return;
    const timer = window.setTimeout(() => setUpgradeToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [upgradeToast]);

  return (
    <div className="space-y-6">
      {/* Page Title & Tab Navigation */}
      <div className="flex flex-col gap-4 border-b border-[#E4E4E7] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#09090B]">
            Account &amp; Billing
          </h1>
          <p className="text-xs sm:text-sm text-[#52525B]">
            Manage your workspace identity, quota usage, and subscription tier.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-md border border-[#E4E4E7] bg-white px-3 py-1 font-mono text-[11px] text-[#52525B] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          Active Plan:{" "}
          <strong className="font-semibold text-[#09090B]">
            {getPlanLabel(currentPlan)}
          </strong>
        </span>
      </div>

      {/* Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="inline-grid grid-cols-2 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] p-1 w-full sm:w-auto"
      >
        {(
          [
            {
              id: "profile",
              label: "Workspace Profile",
              icon: User,
            },
            {
              id: "billing",
              label: "Billing & Plans",
              icon: CreditCard,
            },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(id)}
              className={`relative flex items-center justify-center gap-1.5 sm:gap-2 rounded-md px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? "text-[#09090B]"
                  : "text-[#52525B] hover:text-[#09090B]"
              }`}
            >
              {isActive ? (
                <motion.span
                  layoutId="settings-tab-indicator"
                  transition={{
                    type: "spring",
                    stiffness: 420,
                    damping: 34,
                  }}
                  className="absolute inset-0 rounded-[5px] bg-white border border-[#E4E4E7] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                />
              ) : null}
              <Icon
                className={`relative z-10 h-3.5 w-3.5 ${
                  isActive ? "text-[#09090B]" : "text-[#71717A]"
                }`}
                strokeWidth={1.75}
              />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "profile" ? (
        <div className="space-y-6">
          <SettingsProfileCard
            key={`${activeWorkspace.id}-${activeWorkspace.name}`}
            profileId={initialProfile.id}
            initialFullName={initialProfile.full_name}
            initialWorkspaceName={activeWorkspace.name}
            userEmail={userEmail}
          />
          <SettingsWorkspacesCard
            workspaces={workspaces}
            activeWorkspaceId={activeWorkspace.id}
          />
        </div>
      ) : (
        <SettingsBillingSection
          currentPlan={currentPlan}
          monthlyBriefCount={monthlyBriefCount}
          totalBriefCount={totalBriefCount}
          onPlanChange={setCurrentPlan}
          onUpgradeToast={setUpgradeToast}
        />
      )}

      {/* Upgrade Confirmation Toast */}
      <AnimatePresence>
        {upgradeToast ? (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 flex sm:max-w-sm items-center gap-3 rounded-lg border border-[#E4E4E7] bg-white px-4 py-3 shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#09090B]">
                Workspace Plan Updated
              </p>
              <p className="truncate text-[11px] text-[#52525B]">
                {upgradeToast}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUpgradeToast(null)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-[#71717A] hover:text-[#09090B] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
