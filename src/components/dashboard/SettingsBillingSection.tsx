"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Gauge, Loader2 } from "lucide-react";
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
      "Gemini synthesis + structured fallback",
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
        `Switched to ${getPlanLabel(payload.profile.plan)} · Demo Billing`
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
          className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" strokeWidth={1.75} />
          <span>{billingError}</span>
        </div>
      ) : null}

      {/* Usage Meter Card */}
      <section className="rounded-lg border border-[#E4E4E7] bg-white p-4 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] text-[#18181B]">
              <Gauge className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-semibold text-[#09090B]">
                  Monthly Brief Usage
                </h2>
                <span className="rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] font-medium text-[#09090B]">
                  {getPlanLabel(currentPlan)}
                </span>
              </div>
              <p className="text-xs text-[#52525B] mt-0.5 tabular-nums">
                {currentPlan === "Starter"
                  ? `${monthlyBriefCount} / ${STARTER_MONTHLY_LIMIT} briefs used on Starter this month`
                  : `${monthlyBriefCount} briefs created this month · Unlimited on ${currentPlan}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-medium text-amber-700">
              Demo Billing Mode
            </span>
            <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] text-[#52525B] tabular-nums">
              {totalBriefCount} total
            </span>
          </div>
        </div>

        {currentPlan === "Starter" ? (
          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F4F5] border border-[#E4E4E7]">
              <div
                style={{ width: `${starterUsagePct}%` }}
                className={`h-full rounded-full transition-all duration-300 ${
                  isStarterNearLimit ? "bg-amber-500" : "bg-[#18181B]"
                }`}
              />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-[#71717A] tabular-nums">
              <span>{starterUsagePct}% of monthly quota</span>
              <span>
                {Math.max(0, STARTER_MONTHLY_LIMIT - monthlyBriefCount)}{" "}
                remaining
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
            <span>
              Unlimited brief generation enabled for your{" "}
              <strong>{getPlanLabel(currentPlan)}</strong> workspace.
            </span>
          </div>
        )}
      </section>

      {/* Monthly / Yearly Billing Toggle */}
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-base font-semibold text-[#09090B]">
            Workspace Plans
          </h3>
          <p className="text-xs text-[#52525B]">
            Instant plan switching enabled in demo billing mode — no card
            required.
          </p>
        </div>

        <div className="inline-grid w-full sm:w-auto grid-cols-2 sm:inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#F4F4F5] p-1">
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`rounded-[5px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              billingCycle === "monthly"
                ? "bg-white text-[#09090B] border border-[#E4E4E7] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                : "text-[#52525B] hover:text-[#09090B] border border-transparent"
            }`}
          >
            Monthly
          </button>

          <button
            type="button"
            onClick={() => setBillingCycle("yearly")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              billingCycle === "yearly"
                ? "bg-white text-[#09090B] border border-[#E4E4E7] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                : "text-[#52525B] hover:text-[#09090B] border border-transparent"
            }`}
          >
            <span>Yearly</span>
            <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700">
              -20%
            </span>
          </button>
        </div>
      </div>

      {/* 3 Plan Cards */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
        {PLAN_CARDS.map((card) => {
          const isCurrent = currentPlan === card.planKey;
          const isSwitchingThis = switchingPlan === card.planKey;
          const displayedPrice =
            billingCycle === "yearly"
              ? card.yearlyMonthlyPrice
              : card.monthlyPrice;
          const isProHighlighted = Boolean(card.recommended);

          return (
            <div
              key={card.planKey}
              className={`relative flex flex-col justify-between rounded-lg bg-white p-5 sm:p-6 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
                isProHighlighted
                  ? "border-2 border-[#18181B]"
                  : "border border-[#E4E4E7]"
              }`}
            >
              <div className="space-y-5">
                {/* Plan Header + Badges */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-base font-semibold text-[#09090B]">
                      {card.displayName}
                    </h4>

                    <div className="flex items-center gap-1.5">
                      {isCurrent ? (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                          Current
                        </span>
                      ) : null}
                      {card.recommended ? (
                        <span className="rounded-md border border-[#18181B] bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                          Recommended
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#52525B]">
                    {card.tagline}
                  </p>
                </div>

                {/* Price */}
                <div className="flex items-baseline gap-1.5 border-b border-[#E4E4E7] pb-5">
                  <span className="font-display text-3xl font-semibold tracking-tight text-[#09090B] tabular-nums">
                    ${displayedPrice}
                  </span>
                  <span className="text-xs text-[#52525B]">/mo</span>
                  {billingCycle === "yearly" && card.monthlyPrice > 0 ? (
                    <span className="ml-auto font-mono text-[11px] text-[#71717A] line-through tabular-nums">
                      ${card.monthlyPrice}/mo
                    </span>
                  ) : null}
                </div>

                {/* Feature Checklist */}
                <ul className="space-y-2.5">
                  {card.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-xs text-[#09090B]"
                    >
                      <Check
                        className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5"
                        strokeWidth={2}
                      />
                      <span className="leading-relaxed">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Upgrade / Switch Action */}
              <div className="pt-6 mt-6 border-t border-[#E4E4E7]">
                <button
                  type="button"
                  disabled={isCurrent || switchingPlan !== null}
                  onClick={() => handleSwitchPlan(card.planKey)}
                  className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                    isCurrent
                      ? "border border-[#E4E4E7] bg-[#F4F4F5] text-[#71717A] cursor-default"
                      : isProHighlighted
                        ? "bg-[#18181B] text-white hover:bg-[#27272A] cursor-pointer"
                        : "border border-[#E4E4E7] bg-white text-[#09090B] hover:bg-[#F4F4F5] cursor-pointer"
                  } disabled:opacity-65`}
                >
                  {isSwitchingThis ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Updating plan...</span>
                    </>
                  ) : isCurrent ? (
                    <span>Current plan</span>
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
