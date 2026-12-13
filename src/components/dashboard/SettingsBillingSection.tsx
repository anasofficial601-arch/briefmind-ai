"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Gauge, Loader2, Sparkles } from "lucide-react";
import type { PlanTier, Profile } from "@/types/database";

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

export function getPlanLabel(plan: PlanTier): string {
  if (plan === "Pro") return "Pro Workspace";
  if (plan === "Agency") return "Agency Scale";
  return "Starter";
}

interface SettingsBillingSectionProps {
  currentPlan: PlanTier;
  monthlyBriefCount: number;
  totalBriefCount: number;
  onPlanChange: (plan: PlanTier) => void;
  onUpgradeToast: (message: string) => void;
}

/** Usage meter, monthly/yearly billing toggle, and MVP plan switcher cards. */
export function SettingsBillingSection({
  currentPlan,
  monthlyBriefCount,
  totalBriefCount,
  onPlanChange,
  onUpgradeToast,
}: SettingsBillingSectionProps) {
  const router = useRouter();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [switchingPlan, setSwitchingPlan] = useState<PlanTier | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);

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

      onPlanChange(payload.profile.plan);
      onUpgradeToast(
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
      <section className="surface-card rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-accent-hover">
              <Gauge className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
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

          <div className="flex flex-wrap items-center gap-2">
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

        <div className="inline-grid w-full sm:w-auto grid-cols-2 sm:inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface p-1">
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
              className={`relative flex flex-col justify-between rounded-2xl p-4 sm:p-6 transition-all ${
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
  );
}
