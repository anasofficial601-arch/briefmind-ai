import { STATUS_META } from "@/components/dashboard/briefStatus";
import type { BriefStatus } from "@/types/database";

export default function StatusBadge({ status }: { status: BriefStatus }) {
  const { badgeClass, icon: Icon } = STATUS_META[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}
    >
      <Icon className="h-3 w-3" />
      {status}
    </span>
  );
}
