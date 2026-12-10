import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserAndProfile } from "@/lib/supabase/queries";
import BriefsWorkspace from "@/components/dashboard/BriefsWorkspace";
import { normalizeBriefRow, type Brief } from "@/types/database";

function BriefsWorkspaceSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 rounded-2xl border border-border bg-surface animate-pulse"
          />
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-border bg-surface animate-pulse" />
    </div>
  );
}

async function BriefsLoader() {
  const authContext = await getAuthenticatedUserAndProfile();
  if (!authContext) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { user } = authContext;

  let initialBriefs: Brief[] = [];
  let loadError: string | null = null;

  try {
    const { data, error } = await supabase
      .from("briefs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      loadError = error.message;
    } else if (Array.isArray(data)) {
      initialBriefs = data.map((row) =>
        normalizeBriefRow(row as Record<string, unknown>)
      );
    }
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Unable to load project briefs.";
  }

  return (
    <BriefsWorkspace initialBriefs={initialBriefs} loadError={loadError} />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<BriefsWorkspaceSkeleton />}>
      <BriefsLoader />
    </Suspense>
  );
}
