"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  ChevronsUpDown,
  CreditCard,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  X,
} from "lucide-react";
import BrandMark from "@/components/BrandMark";
import CommandPalette from "@/components/dashboard/CommandPalette";
import CreateWorkspaceModal from "@/components/dashboard/CreateWorkspaceModal";
import {
  DashboardProvider,
  type BriefTemplatePrefill,
} from "@/components/dashboard/DashboardContext";
import NewBriefModal from "@/components/dashboard/NewBriefModal";
import { createClient } from "@/lib/supabase/client";
import type {
  Brief,
  BriefAiModel,
  DashboardUser,
  PlanTier,
  Profile,
  Workspace,
} from "@/types/database";

interface DashboardShellProps {
  user: DashboardUser;
  profile: Profile;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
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

function getWorkspaceInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "W";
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

interface ShellToast {
  title: string;
  headline: string;
}

function WorkspaceSwitcher({
  workspaces,
  activeWorkspace,
  plan,
  isSwitching,
  onSelectWorkspace,
  onOpenCreateModal,
}: {
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  plan: PlanTier;
  isSwitching: boolean;
  onSelectWorkspace: (workspaceId: string) => void;
  onOpenCreateModal: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Switch workspace"
        disabled={isSwitching}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2.5 rounded-lg border border-[#E4E4E7] bg-white p-2.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors hover:bg-[#FAFAFA] disabled:opacity-70 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#18181B] font-display text-xs font-semibold text-white">
            {getWorkspaceInitial(activeWorkspace.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#09090B]">
              {activeWorkspace.name}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0 font-mono text-[10px] leading-4 font-medium ${PLAN_BADGE_STYLES[plan]}`}
              >
                {plan}
              </span>
            </div>
          </div>
        </div>

        {isSwitching ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#71717A]" />
        ) : (
          <ChevronsUpDown
            className="h-3.5 w-3.5 shrink-0 text-[#71717A]"
            strokeWidth={1.75}
          />
        )}
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            role="listbox"
            aria-label="Available workspaces"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-lg border border-[#E4E4E7] bg-white p-1.5 shadow-lg"
          >
            <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
              Workspaces
            </p>

            <div className="max-h-52 overflow-y-auto space-y-0.5">
              {workspaces.map((workspace) => {
                const isActive = workspace.id === activeWorkspace.id;
                return (
                  <button
                    key={workspace.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      setIsOpen(false);
                      onSelectWorkspace(workspace.id);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#F4F4F5] font-medium text-[#09090B]"
                        : "text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border font-display text-[10px] font-semibold ${
                          isActive
                            ? "border-[#18181B] bg-[#18181B] text-white"
                            : "border-[#E4E4E7] bg-[#F4F4F5] text-[#09090B]"
                        }`}
                      >
                        {getWorkspaceInitial(workspace.name)}
                      </span>
                      <span className="truncate">{workspace.name}</span>
                    </div>

                    {isActive ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[#09090B]"
                        strokeWidth={2}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-1 border-t border-[#E4E4E7] pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenCreateModal();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#52525B]" strokeWidth={1.75} />
                <span>Create workspace</span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default function DashboardShell({
  user,
  profile,
  workspaces,
  activeWorkspace,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [newBriefModalOpen, setNewBriefModalOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [modalPrefill, setModalPrefill] =
    useState<BriefTemplatePrefill | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSwitchingWorkspace, setIsSwitchingWorkspace] = useState(false);
  const [toastInfo, setToastInfo] = useState<ShellToast | null>(null);

  const briefCreatedHandlerRef = useRef<
    ((brief: Brief, aiModel?: BriefAiModel) => void) | null
  >(null);
  const openBriefHandlerRef = useRef<((briefId: string) => void) | null>(null);

  const displayName =
    profile.full_name ||
    user.fullName ||
    user.email?.split("@")[0] ||
    "Workspace Member";
  const displayEmail = profile.email || user.email || "No email on file";
  const workspaceName = activeWorkspace.name;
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
    function handleCommandPaletteKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setMobileMenuOpen(false);
        setCommandPaletteOpen((prev) => !prev);
      }
    }

    window.addEventListener("keydown", handleCommandPaletteKeyDown);
    return () =>
      window.removeEventListener("keydown", handleCommandPaletteKeyDown);
  }, []);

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

  const registerOpenBriefHandler = useCallback(
    (handler: (briefId: string) => void) => {
      openBriefHandlerRef.current = handler;
      return () => {
        if (openBriefHandlerRef.current === handler) {
          openBriefHandlerRef.current = null;
        }
      };
    },
    []
  );

  const closeCommandPalette = useCallback(() => {
    setCommandPaletteOpen(false);
  }, []);

  const handleSelectBriefFromPalette = useCallback(
    (briefId: string) => {
      if (openBriefHandlerRef.current) {
        openBriefHandlerRef.current(briefId);
      } else {
        router.push(`/dashboard?brief=${encodeURIComponent(briefId)}`);
      }
    },
    [router]
  );

  const handleNavigateFromPalette = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router]
  );

  const openNewBriefModal = useCallback((prefill?: BriefTemplatePrefill) => {
    setModalPrefill(prefill ?? null);
    setNewBriefModalOpen(true);
  }, []);

  const openCreateWorkspaceModal = useCallback(() => {
    setMobileMenuOpen(false);
    setCreateWorkspaceOpen(true);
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

  const handleSelectWorkspace = useCallback(
    async (workspaceId: string) => {
      if (workspaceId === activeWorkspace.id || isSwitchingWorkspace) return;
      setIsSwitchingWorkspace(true);

      try {
        const response = await fetch("/api/workspaces/active", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          activeWorkspace?: Workspace;
        };

        if (response.ok) {
          setMobileMenuOpen(false);
          router.refresh();
          if (payload.activeWorkspace) {
            setToastInfo({
              headline: "Switched workspace",
              title: payload.activeWorkspace.name,
            });
          }
        }
      } finally {
        setIsSwitchingWorkspace(false);
      }
    },
    [activeWorkspace.id, isSwitchingWorkspace, router]
  );

  const handleWorkspaceCreated = useCallback(
    (workspace: Workspace) => {
      router.refresh();
      setToastInfo({
        headline: "Workspace created",
        title: workspace.name,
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
      openCreateWorkspaceModal,
      registerBriefCreatedHandler,
      registerOpenBriefHandler,
    }),
    [
      openNewBriefModal,
      openCreateWorkspaceModal,
      registerBriefCreatedHandler,
      registerOpenBriefHandler,
    ]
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

          {/* Interactive Workspace Switcher */}
          <WorkspaceSwitcher
            workspaces={workspaces}
            activeWorkspace={activeWorkspace}
            plan={plan}
            isSwitching={isSwitchingWorkspace}
            onSelectWorkspace={handleSelectWorkspace}
            onOpenCreateModal={openCreateWorkspaceModal}
          />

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

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Open command palette (Ctrl+K)"
                className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-[#71717A] transition-colors hover:border-[#D4D4D8] hover:bg-[#F4F4F5] hover:text-[#18181B] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span className="hidden sm:inline pr-2">Quick jump...</span>
                <kbd className="hidden sm:inline-flex items-center rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] leading-none font-medium text-[#52525B]">
                  Ctrl K
                </kbd>
              </button>

              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] text-[#52525B]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                {plan} Plan
              </span>
            </div>
          </header>

          {/* Page Outlet */}
          <main className="flex-1 min-w-0">
            <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
              {children}
            </div>
          </main>
        </div>

        {/* Global Command Palette */}
        <CommandPalette
          isOpen={commandPaletteOpen}
          onClose={closeCommandPalette}
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          isSwitchingWorkspace={isSwitchingWorkspace}
          onSelectWorkspace={handleSelectWorkspace}
          onCreateNewBrief={() => openNewBriefModal()}
          onSelectBrief={handleSelectBriefFromPalette}
          onNavigate={handleNavigateFromPalette}
        />

        {/* AI Brief Creation Modal */}
        <NewBriefModal
          isOpen={newBriefModalOpen}
          initialValues={modalPrefill}
          onClose={handleCloseNewBriefModal}
          onCreated={handleBriefCreated}
        />

        {/* Create Workspace Modal */}
        <CreateWorkspaceModal
          isOpen={createWorkspaceOpen}
          onClose={() => setCreateWorkspaceOpen(false)}
          onCreated={handleWorkspaceCreated}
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
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-600"
                strokeWidth={1.75}
              />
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
