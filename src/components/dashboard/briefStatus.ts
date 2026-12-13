import { CheckCircle2, Clock3, FileEdit, type LucideIcon } from "lucide-react";
import type { BriefStatus } from "@/types/database";

export const BRIEF_STATUS_OPTIONS: readonly BriefStatus[] = [
  "Draft",
  "In Review",
  "Approved",
] as const;

export const STATUS_META: Record<
  BriefStatus,
  {
    badgeClass: string;
    dotClass: string;
    icon: LucideIcon;
  }
> = {
  Approved: {
    badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    dotClass: "bg-emerald-600",
    icon: CheckCircle2,
  },
  "In Review": {
    badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
    dotClass: "bg-amber-500",
    icon: Clock3,
  },
  Draft: {
    badgeClass: "bg-zinc-100 text-zinc-700 border border-zinc-200",
    dotClass: "bg-zinc-500",
    icon: FileEdit,
  },
};

export function formatBriefDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
