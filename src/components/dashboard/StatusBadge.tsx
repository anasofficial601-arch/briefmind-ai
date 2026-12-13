import { STATUS_META } from "@/components/dashboard/briefStatus";
import type { BriefStatus } from "@/types/database";

export default function StatusBadge({ status }: { status: BriefStatus }) {
  const { badgeClass, dotClass } = STATUS_META[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${badgeClass}`}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}
