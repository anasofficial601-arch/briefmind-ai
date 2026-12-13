"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, CreditCard, User, X } from "lucide-react";
import type { PlanTier, Profile } from "@/types/database";
import { SettingsProfileCard } from "./SettingsProfileCard";
import { getPlanLabel, SettingsBillingSection } from "./SettingsBillingSection";

interface SettingsViewProps {
  initialProfile: Profile;
  userEmail: string;
  monthlyBriefCount: number;
  totalBriefCount: number;
}

type SettingsTab = "profile" | "billing";

/** Settings workspace switching between Workspace Profile and Billing & Plans. */
export default function SettingsView({
  initialProfile,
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
      {/* Tab Navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="inline-grid grid-cols-2 rounded-xl border border-border bg-surface p-1 w-full sm:w-auto"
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
                className={`relative flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? "text-foreground"
                    : "text-muted hover:text-foreground"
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
                    className="absolute inset-0 rounded-lg bg-surface-active border border-border shadow-sm"
                  />
                ) : null}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 ${
                    isActive ? "text-accent-hover" : "text-subtle"
                  }`}
                />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full border border-border bg-surface px-3 py-1 font-mono text-[11px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-approved" />
          Active Plan:{" "}
          <strong className="text-foreground">
            {getPlanLabel(currentPlan)}
          </strong>
        </span>
      </div>

      {activeTab === "profile" ? (
        <SettingsProfileCard
          profileId={initialProfile.id}
          initialFullName={initialProfile.full_name}
          initialWorkspaceName={initialProfile.workspace_name}
          userEmail={userEmail}
        />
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
            className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-emerald-500/35 bg-surface/95 px-4 py-3 shadow-2xl backdrop-blur-md"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-approved" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground">
                Workspace Plan Updated
              </p>
              <p className="truncate text-[11px] text-muted">{upgradeToast}</p>
            </div>
            <button
              type="button"
              onClick={() => setUpgradeToast(null)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-subtle hover:text-foreground transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
