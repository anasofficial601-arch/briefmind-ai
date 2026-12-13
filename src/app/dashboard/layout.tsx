import { Suspense } from "react";
import { redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { getAuthenticatedUserAndProfile } from "@/lib/supabase/queries";

function DashboardLayoutSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#E4E4E7] bg-[#F4F4F5] p-4 space-y-5">
        <div className="h-7 w-32 rounded-md bg-zinc-200 animate-pulse" />
        <div className="h-16 rounded-lg bg-white border border-[#E4E4E7] animate-pulse" />
        <div className="space-y-2">
          <div className="h-9 rounded-md bg-white animate-pulse" />
          <div className="h-9 rounded-md bg-zinc-200/70 animate-pulse" />
        </div>
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="h-14 border-b border-[#E4E4E7] bg-white px-6 flex items-center justify-between">
          <div className="h-4 w-40 rounded bg-zinc-200 animate-pulse" />
          <div className="h-6 w-24 rounded-md bg-zinc-100 animate-pulse" />
        </header>
        <main className="flex-1">
          <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            <div className="h-24 rounded-lg border border-[#E4E4E7] bg-white animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[0, 1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-28 rounded-lg border border-[#E4E4E7] bg-white animate-pulse"
                />
              ))}
            </div>
            <div className="h-72 rounded-lg border border-[#E4E4E7] bg-white animate-pulse" />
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
      workspaces={authContext.workspaces}
      activeWorkspace={authContext.activeWorkspace}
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
