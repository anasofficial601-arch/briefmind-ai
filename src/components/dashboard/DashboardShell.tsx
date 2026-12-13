"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import BrandMark from "@/components/BrandMark";
import { createClient } from "@/lib/supabase/client";
import {
  DashboardProvider,
  type BriefTemplatePrefill,
} from "@/components/dashboard/DashboardContext";
import NewBriefModal from "@/components/dashboard/NewBriefModal";
import type {
  Brief,
  BriefAiModel,
  DashboardUser,
  PlanTier,
  Profile,
} from "@/types/database";

interface DashboardShellProps {
  user: DashboardUser;
  profile: Profile;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Client Briefs",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/dashboard/settings",
    label: "Account & Billing",
    icon: CreditCard,
    exact: false,
  },
] as const;

const PLAN_BADGE_STYLES: Record<PlanTier, string> = {
  Starter: "border-[#E4E4E7] bg-[#F4F4F5] text-[#52525B]",
  Pro: "border-blue-200 bg-blue-50 text-[#2563EB]",
  Agency: "border-[#18181B] bg-[#18181B] text-white",
};

function getInitials(name: string | null, email: string | null): string {
  const source = name?.trim() || email?.split("@")[0] || "BM";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/settings")) {
    return "Account & Billing";
  }
  return "Client Briefs";
}

function formatAiModelToast(aiModel?: BriefAiModel): string {
  if (aiModel === "gemini-3.8-flash") {
    return "Brief generated via Gemini 3.8 Flash";
  }
  if (aiModel === "gemini-3.5-flash-lite") {
    return "Brief generated via Gemini 3.5 Flash-Lite";
  }
  return "Brief generated via Structured Template";
}

interface BriefCreatedToast {
  title: string;
  headline: string;
}

export default function DashboardShell({
  user,
  profile,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newBriefModalOpen, setNewBriefModalOpen] = useState(false);
  const [modalPrefill, setModalPrefill] =
    useState<BriefTemplatePrefill | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [toastInfo, setToastInfo] = useState<BriefCreatedToast | null>(null);

  const briefCreatedHandlerRef = useRef<
    ((brief: Brief, aiModel?: BriefAiModel) => void) | null
  >(null);

  const displayName =
    profile.full_name ||
    user.fullName ||
    user.email?.split("@")[0] ||
    "Workspace Member";
  const displayEmail = profile.email || user.email || "No email on file";
  const workspaceName =
    profile.workspace_name || user.workspaceName || "Personal Workspace";
  const plan = profile.plan || "Starter";
  const initials = getInitials(displayName, displayEmail);
  const pageTitle = getPageTitle(pathname);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!toastInfo) return;
    const timer = window.setTimeout(() => setToastInfo(null), 4800);
    return () => window.clearTimeout(timer);
  }, [toastInfo]);

  const registerBriefCreatedHandler = useCallback(
    (handler: (brief: Brief, aiModel?: BriefAiModel) => void) => {
      briefCreatedHandlerRef.current = handler;
      return () => {
        if (briefCreatedHandlerRef.current === handler) {
          briefCreatedHandlerRef.current = null;
        }
      };
    },
    []
  );

  const openNewBriefModal = useCallback((prefill?: BriefTemplatePrefill) => {
    setModalPrefill(prefill ?? null);
    setNewBriefModalOpen(true);
  }, []);

  const handleCloseNewBriefModal = useCallback(() => {
    setNewBriefModalOpen(false);
    setModalPrefill(null);
  }, []);

  const handleBriefCreated = useCallback(
    (brief: Brief, aiModel?: BriefAiModel) => {
      if (briefCreatedHandlerRef.current) {
        briefCreatedHandlerRef.current(brief, aiModel);
      } else {
        router.push("/dashboard");
      }
      router.refresh();
      setToastInfo({
        title: brief.title,
        headline: formatAiModelToast(aiModel),
      });
    },
    [router]
  );

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setIsSigningOut(false);
      router.replace("/login");
    }
  }

  const contextValue = useMemo(
    () => ({
      openNewBriefModal,
      registerBriefCreatedHandler,
    }),
    [openNewBriefModal, registerBriefCreatedHandler]
  );

  function renderSidebarContent(isMobile = false) {
    return (
      <div className="flex h-full flex-col justify-between bg-[#F4F4F5] p-4">
        <div className="space-y-5">
          {/* Logo + Mobile Close */}
          <div className="flex items-center justify-between px-1 pt-1">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 focus-visible:outline-none"
            >
              <BrandMark className="h-7 w-7" />
              <span className="font-display text-sm font-semibold tracking-tight text-[#09090B]">
                BriefMind AI
              </span>
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-[#52525B] hover:bg-zinc-200/70 hover:text-[#09090B] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : null}
          </div>

          {/* Workspace Badge & Plan Pill */}
          <div className="rounded-lg border border-[#E4E4E7] bg-white p-3 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                Workspace
              </span>
              <span
                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium ${PLAN_BADGE_STYLES[plan]}`}
              >
                {plan}
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#52525B]" strokeWidth={1.75} />
              <p className="truncate text-xs font-medium text-[#09090B]">
                {workspaceName}
              </p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Dashboard navigation" className="space-y-1">
            <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
              Navigation
            </p>
            {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
              const isActive = exact
                ? pathname === href
                : pathname.startsWith(href);

              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => {
                    if (isMobile) setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white text-[#09090B] border border-[#E4E4E7] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                      : "text-[#52525B] hover:bg-zinc-200/60 hover:text-[#09090B] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#09090B]" : "text-[#71717A]"
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Card + Sign Out */}
        <div className="space-y-2 border-t border-[#E4E4E7] pt-4">
          <div className="flex items-center gap-2.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] font-mono text-xs font-semibold text-[#09090B]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-[#09090B]">
                {displayName}
              </p>
              <p className="truncate font-mono text-[11px] text-[#71717A]">
                {displayEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B] disabled:opacity-60 cursor-pointer"
          >
            {isSigningOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <DashboardProvider value={contextValue}>
      <div className="relative min-h-screen bg-[#FAFAFA] text-[#09090B] flex overflow-x-hidden">
        {/* Desktop Fixed Sidebar */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-r border-[#E4E4E7]">
          {renderSidebarContent(false)}
        </aside>

        {/* Mobile Slide-over Sidebar */}
        <AnimatePresence>
          {mobileMenuOpen ? (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
                aria-hidden="true"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                className="fixed inset-y-0 left-0 w-64 border-r border-[#E4E4E7] shadow-xl"
              >
                {renderSidebarContent(true)}
              </motion.aside>
            </div>
          ) : null}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="relative flex flex-1 flex-col lg:pl-64 min-w-0">
          {/* Clean Breadcrumb Top Bar */}
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E4E4E7] bg-white/95 px-4 sm:px-6 lg:px-8 backdrop-blur-sm">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-xs sm:text-sm min-w-0"
              >
                <span className="hidden sm:inline truncate text-[#71717A]">
                  {workspaceName}
                </span>
                <span className="hidden sm:inline text-[#D4D4D8]">/</span>
                <span className="font-display truncate font-semibold tracking-tight text-[#09090B]">
                  {pageTitle}
                </span>
              </nav>
            </div>

            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] text-[#52525B]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {plan} Plan
            </span>
          </header>

          {/* Page Outlet */}
          <main className="flex-1 min-w-0">
            <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
              {children}
            </div>
          </main>
        </div>

        {/* AI Brief Creation Modal */}
        <NewBriefModal
          isOpen={newBriefModalOpen}
          initialValues={modalPrefill}
          onClose={handleCloseNewBriefModal}
          onCreated={handleBriefCreated}
        />

        {/* Clean Light Toast */}
        <AnimatePresence>
          {toastInfo ? (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 flex sm:max-w-sm items-center gap-3 rounded-lg border border-[#E4E4E7] bg-white px-4 py-3 shadow-lg"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#09090B]">
                  {toastInfo.headline}
                </p>
                <p className="truncate text-[11px] text-[#52525B]">
                  {toastInfo.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setToastInfo(null)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-[#71717A] hover:text-[#09090B] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </DashboardProvider>
  );
}
