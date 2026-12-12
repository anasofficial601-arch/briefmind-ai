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
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DashboardProvider } from "@/components/dashboard/DashboardContext";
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
    label: "Overview",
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
  Starter: "border-slate-500/30 bg-slate-500/15 text-slate-300",
  Pro: "border-indigo-500/35 bg-indigo-500/15 text-indigo-300",
  Agency: "border-violet-500/35 bg-violet-500/15 text-violet-300",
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
  return "Overview";
}

function formatAiModelToast(aiModel?: BriefAiModel): string {
  if (aiModel === "gemini-3.8-flash") {
    return "Brief generated via Gemini 3.8 Flash";
  }
  if (aiModel === "gemini-3.5-flash-lite") {
    return "Brief generated via Gemini 3.5 Flash-Lite";
  }
  return "Brief generated via Smart Fallback";
}

interface BriefCreatedToast {
  title: string;
  headline: string;
  isGemini: boolean;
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
        isGemini:
          aiModel === "gemini-3.8-flash" ||
          aiModel === "gemini-3.5-flash-lite",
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
      router.refresh();
    }
  }

  const contextValue = useMemo(
    () => ({
      openNewBriefModal: () => setNewBriefModalOpen(true),
      registerBriefCreatedHandler,
    }),
    [registerBriefCreatedHandler]
  );

  function renderSidebarContent(isMobile = false) {
    return (
      <div className="flex h-full flex-col justify-between bg-surface p-4">
        <div className="space-y-5">
          {/* Logo + Mobile Close */}
          <div className="flex items-center justify-between px-1 pt-1">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 group focus-visible:outline-none"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-accent-violet text-white shadow-md shadow-accent/25 ring-1 ring-white/15">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="font-display text-base font-semibold tracking-tight text-foreground">
                BriefMind AI
              </span>
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-foreground transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {/* Workspace Badge & Plan Pill */}
          <div className="rounded-xl border border-border bg-input p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                Workspace
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${PLAN_BADGE_STYLES[plan]}`}
              >
                {plan}
              </span>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-accent-hover" />
              <p className="truncate text-xs font-medium text-foreground">
                {workspaceName}
              </p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Dashboard navigation" className="space-y-1">
            <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-subtle">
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
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-surface-active text-foreground border border-border shadow-sm"
                      : "text-muted hover:bg-surface-hover hover:text-foreground border border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-accent-hover" : "text-subtle"
                    }`}
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Card + Sign Out */}
        <div className="space-y-2.5 border-t border-border pt-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-input px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent/30 to-accent-violet/30 border border-indigo-400/25 font-mono text-xs font-semibold text-indigo-200">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {displayName}
              </p>
              <p className="truncate font-mono text-[11px] text-subtle">
                {displayEmail}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-transparent px-3 py-2 text-xs font-medium text-muted transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-foreground disabled:opacity-60 cursor-pointer"
          >
            {isSigningOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <DashboardProvider value={contextValue}>
      <div className="min-h-screen bg-canvas text-foreground flex">
        {/* Desktop Fixed Sidebar */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col border-r border-border">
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
                className="fixed inset-0 bg-black/70 backdrop-blur-xs"
                aria-hidden="true"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                className="fixed inset-y-0 left-0 w-64 border-r border-border shadow-2xl"
              >
                {renderSidebarContent(true)}
              </motion.aside>
            </div>
          ) : null}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-canvas/85 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-muted hover:text-foreground hover:border-border-strong lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline truncate text-subtle">
                  {workspaceName}
                </span>
                <span className="hidden sm:inline text-subtle">/</span>
                <h1 className="font-display truncate text-base font-semibold tracking-tight text-foreground">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setNewBriefModalOpen(true)}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-violet px-3.5 py-2 text-xs sm:text-sm font-medium text-white shadow-md shadow-accent/25 transition-all hover:brightness-110 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New AI Brief</span>
            </button>
          </header>

          {/* Page Outlet */}
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>
        </div>

        {/* AI Brief Creation Modal */}
        <NewBriefModal
          isOpen={newBriefModalOpen}
          onClose={() => setNewBriefModalOpen(false)}
          onCreated={handleBriefCreated}
        />

        {/* Subtle Success Toast */}
        <AnimatePresence>
          {toastInfo ? (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-emerald-500/35 bg-surface/95 px-4 py-3 shadow-2xl backdrop-blur-md"
            >
              {toastInfo.isGemini ? (
                <Sparkles className="h-4 w-4 shrink-0 text-accent-hover" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-approved" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground">
                  {toastInfo.headline}
                </p>
                <p className="truncate text-[11px] text-muted">
                  {toastInfo.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setToastInfo(null)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-subtle hover:text-foreground transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </DashboardProvider>
  );
}
