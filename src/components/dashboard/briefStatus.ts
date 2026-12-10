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
    badgeClass: "badge-approved",
    dotClass: "bg-approved",
    icon: CheckCircle2,
  },
  "In Review": {
    badgeClass: "badge-review",
    dotClass: "bg-review",
    icon: Clock3,
  },
  Draft: {
    badgeClass: "badge-draft",
    dotClass: "bg-draft",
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
