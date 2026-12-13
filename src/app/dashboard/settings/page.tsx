import { Suspense } from "react";
import { redirect } from "next/navigation";
import SettingsView from "@/components/dashboard/SettingsView";
import { getAuthenticatedUserAndProfile } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-72 rounded-md bg-white animate-pulse border border-[#E4E4E7]" />
      <div className="h-80 rounded-lg border border-[#E4E4E7] bg-white animate-pulse" />
    </div>
  );
}

async function SettingsContent() {
  const authContext = await getAuthenticatedUserAndProfile();
  if (!authContext) {
    redirect("/login");
  }

  const { user, profile, workspaces, activeWorkspace } = authContext;

  let monthlyBriefCount = 0;
  let totalBriefCount = 0;

  try {
    const supabase = await createClient();
    const now = new Date();
    const startOfMonthMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);

    const { data, error } = await supabase
      .from("briefs")
      .select("created_at")
      .eq("user_id", user.id);

    if (!error && Array.isArray(data)) {
      totalBriefCount = data.length;
      monthlyBriefCount = data.filter((row) => {
        const createdAt = (row as { created_at?: unknown }).created_at;
        if (typeof createdAt !== "string") return false;
        const parsed = new Date(createdAt).getTime();
        return !Number.isNaN(parsed) && parsed >= startOfMonthMs;
      }).length;
    }
  } catch {
    monthlyBriefCount = 0;
    totalBriefCount = 0;
  }

  return (
    <SettingsView
      initialProfile={profile}
      workspaces={workspaces}
      activeWorkspace={activeWorkspace}
      userEmail={profile.email ?? user.email ?? ""}
      monthlyBriefCount={monthlyBriefCount}
      totalBriefCount={totalBriefCount}
    />
  );
}

export default function DashboardSettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
