import { Suspense } from "react";
import { redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { getAuthenticatedUserAndProfile } from "@/lib/supabase/queries";

function DashboardLayoutSkeleton() {
  return (
    <div className="min-h-screen bg-canvas flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-border bg-surface p-4 space-y-5">
        <div className="h-8 w-36 rounded-lg bg-surface-active animate-pulse" />
        <div className="h-16 rounded-xl bg-input border border-border animate-pulse" />
        <div className="space-y-2">
          <div className="h-9 rounded-xl bg-surface-active animate-pulse" />
          <div className="h-9 rounded-xl bg-surface-active/50 animate-pulse" />
        </div>
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="h-16 border-b border-border bg-canvas px-6 flex items-center justify-between">
          <div className="h-5 w-40 rounded bg-surface animate-pulse" />
          <div className="h-9 w-32 rounded-xl bg-surface animate-pulse" />
        </header>
        <main className="flex-1">
          <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            <div className="h-28 rounded-2xl border border-white/[0.08] bg-[#0D111A]/90 animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-28 rounded-2xl border border-white/[0.08] bg-[#0D111A]/90 animate-pulse"
                />
              ))}
            </div>
            <div className="h-72 rounded-2xl border border-white/[0.08] bg-[#0D111A]/90 animate-pulse" />
          </div>
        </main>
      </div>
    </div>
  );
}

async function DashboardAuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const authContext = await getAuthenticatedUserAndProfile();
  if (!authContext) {
    redirect("/login");
  }

  return (
    <DashboardShell
      key={authContext.dashboardUser.id}
      user={authContext.dashboardUser}
      profile={authContext.profile}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardLayoutSkeleton />}>
      <DashboardAuthGate>{children}</DashboardAuthGate>
    </Suspense>
  );
}
