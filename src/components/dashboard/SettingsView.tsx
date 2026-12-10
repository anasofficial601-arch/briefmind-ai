"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Gauge,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import type { PlanTier, Profile } from "@/types/database";

interface SettingsViewProps {
  initialProfile: Profile;
  userEmail: string;
  monthlyBriefCount: number;
  totalBriefCount: number;
}

type SettingsTab = "profile" | "billing";
type BillingCycle = "monthly" | "yearly";

interface PlanConfig {
  planKey: PlanTier;
  displayName: string;
  tagline: string;
  monthlyPrice: number;
  yearlyMonthlyPrice: number;
  recommended?: boolean;
  features: readonly string[];
}

const STARTER_MONTHLY_LIMIT = 10;

const PLAN_CARDS: readonly PlanConfig[] = [
  {
    planKey: "Starter",
    displayName: "Starter",
    tagline: "Essential brief workspace for solo creators & testing.",
    monthlyPrice: 0,
    yearlyMonthlyPrice: 0,
    features: [
      "Up to 10 AI briefs per month",
      "Structured executive summaries & timelines",
      "Draft, In Review, and Approved workflows",
      "1 personal workspace",
    ],
  },
  {
    planKey: "Pro",
    displayName: "Pro Workspace",
    tagline: "Built for fast-moving product & creative leads.",
    monthlyPrice: 29,
    yearlyMonthlyPrice: 23,
    recommended: true,
    features: [
      "Unlimited AI brief generations",
      "All tones & category strategy templates",
      "GPT-4o-mini synthesis + instant fallback",
      "Priority workspace status & checklist sync",
    ],
  },
  {
    planKey: "Agency",
    displayName: "Agency Scale",
    tagline: "High-throughput brief operations for multi-client teams.",
    monthlyPrice: 79,
    yearlyMonthlyPrice: 63,
    features: [
      "Everything in Pro Workspace",
      "Unlimited client briefs & multi-brand pipelines",
      "Executive stakeholder approval tracking",
      "Dedicated onboarding & SLA support",
    ],
  },
] as const;

const INPUT_CLASS =
  "w-full rounded-xl border border-border bg-input pl-9 pr-3.5 py-2.5 text-sm text-foreground placeholder:text-subtle transition-colors focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-60";

function getPlanLabel(plan: PlanTier): string {
  if (plan === "Pro") return "Pro Workspace";
  if (plan === "Agency") return "Agency Scale";
  return "Starter";
}

export default function SettingsView({
  initialProfile,
  userEmail,
  monthlyBriefCount,
  totalBriefCount,
}: SettingsViewProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [fullName, setFullName] = useState(initialProfile.full_name ?? "");
  const [workspaceName, setWorkspaceName] = useState(
    initialProfile.workspace_name ?? "Personal Workspace"
  );
  const [currentPlan, setCurrentPlan] = useState<PlanTier>(
    initialProfile.plan
  );

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [switchingPlan, setSwitchingPlan] = useState<PlanTier | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [upgradeToast, setUpgradeToast] = useState<string | null>(null);

  useEffect(() => {
    if (!profileSaved) return;
    const timer = window.setTimeout(() => setProfileSaved(false), 3200);
    return () => window.clearTimeout(timer);
  }, [profileSaved]);

  useEffect(() => {
    if (!upgradeToast) return;
    const timer = window.setTimeout(() => setUpgradeToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [upgradeToast]);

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

  async function handleSwitchPlan(targetPlan: PlanTier) {
    if (targetPlan === currentPlan || switchingPlan !== null) return;

    setBillingError(null);
    setSwitchingPlan(targetPlan);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: targetPlan }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        profile?: Profile;
        error?: string;
      };

      if (!response.ok || !payload.profile) {
        setBillingError(
          payload.error ?? "Could not switch plan. Please try again."
        );
        return;
      }

      setCurrentPlan(payload.profile.plan);
      setUpgradeToast(
        `Switched to ${getPlanLabel(payload.profile.plan)} · MVP Demo Billing Mode`
      );
      router.refresh();
    } catch (err) {
      setBillingError(
        err instanceof Error ? err.message : "Network error updating plan."
      );
    } finally {
      setSwitchingPlan(null);
    }
  }

  const starterUsagePct = Math.min(
    100,
    Math.round((monthlyBriefCount / STARTER_MONTHLY_LIMIT) * 100)
  );
  const isStarterNearLimit =
    currentPlan === "Starter" && monthlyBriefCount >= 8;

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
                className={`relative flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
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
          Active Plan: <strong className="text-foreground">{getPlanLabel(currentPlan)}</strong>
        </span>
      </div>

      {/* Tab Panel: Workspace Profile */}
      {activeTab === "profile" ? (
        <section className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <p className="min-w-0 flex-1 font-mono text-[11px] text-subtle truncate">
                ID: {initialProfile.id}
              </p>

              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-4 py-2.5 text-xs sm:text-sm font-medium text-white shadow-lg shadow-accent/25 transition-all hover:brightness-110 disabled:opacity-65 cursor-pointer"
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
      ) : (
        /* Tab Panel: Billing & Plans */
        <div className="space-y-6">
          {billingError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{billingError}</span>
            </div>
          ) : null}

          {/* Usage Meter Card */}
          <section className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-accent-hover">
                  <Gauge className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-base font-semibold text-foreground">
                      Monthly AI Brief Usage
                    </h2>
                    <span className="rounded-full border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-[10px] font-medium text-indigo-300">
                      {getPlanLabel(currentPlan)}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    {currentPlan === "Starter"
                      ? `${monthlyBriefCount} / ${STARTER_MONTHLY_LIMIT} Briefs used on Starter this month`
                      : `${monthlyBriefCount} Briefs created this month · Unlimited on ${currentPlan}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[10px] font-medium text-review">
                  MVP Demo Billing Mode
                </span>
                <span className="rounded-full border border-border bg-input px-3 py-1 font-mono text-[11px] text-muted">
                  {totalBriefCount} total
                </span>
              </div>
            </div>

            {currentPlan === "Starter" ? (
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-input border border-border">
                  <div
                    style={{ width: `${starterUsagePct}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      isStarterNearLimit
                        ? "bg-gradient-to-r from-amber-500 to-rose-500"
                        : "bg-gradient-to-r from-accent to-accent-violet"
                    }`}
                  />
                </div>
                <div className="flex justify-between font-mono text-[10px] text-subtle">
                  <span>{starterUsagePct}% of monthly quota</span>
                  <span>
                    {Math.max(0, STARTER_MONTHLY_LIMIT - monthlyBriefCount)}{" "}
                    remaining
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                <Sparkles className="h-4 w-4 shrink-0 text-approved" />
                <span>
                  Unlimited AI brief synthesis unlocked for your{" "}
                  <strong>{getPlanLabel(currentPlan)}</strong> workspace.
                </span>
              </div>
            )}
          </section>

          {/* Monthly / Yearly Billing Toggle */}
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-base font-semibold text-foreground">
                Choose Your Workspace Plan
              </h3>
              <p className="text-xs text-muted">
                Instant plan switching enabled in MVP Demo Billing Mode — no card
                required.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface p-1">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  billingCycle === "monthly"
                    ? "bg-surface-active text-foreground border border-border"
                    : "text-muted hover:text-foreground border border-transparent"
                }`}
              >
                Monthly
              </button>

              <button
                type="button"
                onClick={() => setBillingCycle("yearly")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  billingCycle === "yearly"
                    ? "bg-surface-active text-foreground border border-border"
                    : "text-muted hover:text-foreground border border-transparent"
                }`}
              >
                <span>Yearly</span>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-approved">
                  Save 20%
                </span>
              </button>
            </div>
          </div>

          {/* 3 Plan Cards */}
          <div className="grid gap-5 lg:grid-cols-3">
            {PLAN_CARDS.map((card) => {
              const isCurrent = currentPlan === card.planKey;
              const isSwitchingThis = switchingPlan === card.planKey;
              const displayedPrice =
                billingCycle === "yearly"
                  ? card.yearlyMonthlyPrice
                  : card.monthlyPrice;
              const isProHighlighted = card.recommended;

              return (
                <div
                  key={card.planKey}
                  className={`relative flex flex-col justify-between rounded-2xl p-6 transition-all ${
                    isProHighlighted
                      ? "surface-card border-indigo-500/45 shadow-[0_0_40px_-14px_rgba(99,102,241,0.35)]"
                      : "surface-card"
                  }`}
                >
                  {isProHighlighted ? (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-24 rounded-t-2xl bg-[radial-gradient(ellipse_75%_80%_at_50%_-20%,rgba(99,102,241,0.22),transparent)]"
                    />
                  ) : null}

                  <div className="relative space-y-5">
                    {/* Plan Header + Badges */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-foreground">
                          {card.displayName}
                        </h4>

                        <div className="flex items-center gap-1.5">
                          {isCurrent ? (
                            <span className="badge-approved rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium">
                              Current
                            </span>
                          ) : null}
                          {card.recommended ? (
                            <span className="rounded-full border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-[10px] font-medium text-indigo-300">
                              Recommended
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-muted">
                        {card.tagline}
                      </p>
                    </div>

                    {/* Price */}
                    <div className="flex items-baseline gap-2 border-b border-border pb-5">
                      <span className="font-display text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                        ${displayedPrice}
                      </span>
                      <span className="text-xs text-muted">/mo</span>
                      {billingCycle === "yearly" && card.monthlyPrice > 0 ? (
                        <span className="ml-auto font-mono text-[11px] text-subtle line-through">
                          ${card.monthlyPrice}/mo
                        </span>
                      ) : null}
                    </div>

                    {/* Feature Checklist */}
                    <ul className="space-y-2.5">
                      {card.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-xs text-foreground/90"
                        >
                          <Check className="h-4 w-4 shrink-0 text-approved mt-0.5" />
                          <span className="leading-relaxed">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Upgrade / Switch Action */}
                  <div className="relative pt-6 mt-6 border-t border-border">
                    <button
                      type="button"
                      disabled={isCurrent || switchingPlan !== null}
                      onClick={() => handleSwitchPlan(card.planKey)}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium transition-all ${
                        isCurrent
                          ? "border border-border bg-input text-muted cursor-default"
                          : isProHighlighted
                            ? "bg-gradient-to-r from-accent to-accent-violet text-white shadow-lg shadow-accent/25 hover:brightness-110 cursor-pointer"
                            : "border border-border bg-surface-active text-foreground hover:border-border-strong hover:bg-surface-hover cursor-pointer"
                      } disabled:opacity-65`}
                    >
                      {isSwitchingThis ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Updating plan...</span>
                        </>
                      ) : isCurrent ? (
                        <span>Current Plan</span>
                      ) : card.planKey === "Starter" ? (
                        <span>Switch to Starter</span>
                      ) : (
                        <span>Upgrade to {card.displayName}</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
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
