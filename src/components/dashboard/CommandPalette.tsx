"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CornerDownLeft,
  CreditCard,
  FileText,
  LayoutDashboard,
  Loader2,
  Plus,
  Search,
  type LucideIcon,
} from "lucide-react";
import { normalizeBriefRow, type Brief, type Workspace } from "@/types/database";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  isSwitchingWorkspace: boolean;
  onSelectWorkspace: (workspaceId: string) => Promise<void> | void;
  onCreateNewBrief: () => void;
  onSelectBrief: (briefId: string) => void;
  onNavigate: (href: string) => void;
}

interface CommandPalettePanelProps extends Omit<CommandPaletteProps, "isOpen"> {
  cachedBriefs: Brief[] | null;
  onBriefsLoaded: (workspaceId: string, briefs: Brief[]) => void;
}

type CommandItem =
  | {
      key: string;
      group: "actions";
      label: string;
      subtitle: string;
      icon: LucideIcon;
      keywords: string;
      onSelect: () => void;
    }
  | {
      key: string;
      group: "workspaces";
      workspace: Workspace;
      isActive: boolean;
      keywords: string;
      onSelect: () => void;
    }
  | {
      key: string;
      group: "briefs";
      brief: Brief;
      keywords: string;
      onSelect: () => void;
    };

function getWorkspaceInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : "W";
}

function CommandPalettePanel({
  onClose,
  workspaces,
  activeWorkspace,
  isSwitchingWorkspace,
  onSelectWorkspace,
  onCreateNewBrief,
  onSelectBrief,
  onNavigate,
  cachedBriefs,
  onBriefsLoaded,
}: CommandPalettePanelProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [briefs, setBriefs] = useState<Brief[]>(cachedBriefs ?? []);
  const [isLoadingBriefs, setIsLoadingBriefs] = useState(cachedBriefs === null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isCancelled = false;

    async function fetchBriefs() {
      try {
        const response = await fetch("/api/briefs", {
          signal: controller.signal,
          cache: "no-store",
        });

        const payload = (await response.json().catch(() => ({}))) as {
          briefs?: Record<string, unknown>[];
          error?: string;
        };

        if (isCancelled) return;

        if (!response.ok || !Array.isArray(payload.briefs)) {
          setLoadError(payload.error ?? "Unable to load workspace briefs.");
          return;
        }

        const normalized = payload.briefs.map((row) => normalizeBriefRow(row));
        setBriefs(normalized);
        setLoadError(null);
        onBriefsLoaded(activeWorkspace.id, normalized);
      } catch (err) {
        if (
          isCancelled ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setLoadError("Unable to load workspace briefs.");
      } finally {
        if (!isCancelled) {
          setIsLoadingBriefs(false);
        }
      }
    }

    void fetchBriefs();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [activeWorkspace.id, onBriefsLoaded]);

  const { actions, workspaceItems, briefItems, flatItems } = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const matches = (haystack: string) =>
      !normalizedQuery || haystack.toLowerCase().includes(normalizedQuery);

    const allActions: Extract<CommandItem, { group: "actions" }>[] = [
      {
        key: "action-new-brief",
        group: "actions",
        label: "Create new brief",
        subtitle: "Open the AI brief generator modal",
        icon: Plus,
        keywords: "create new brief generate ai modal add",
        onSelect: () => {
          onClose();
          onCreateNewBrief();
        },
      },
      {
        key: "action-nav-briefs",
        group: "actions",
        label: "Go to Client Briefs",
        subtitle: "View workspace briefs, pipeline, and metrics",
        icon: LayoutDashboard,
        keywords: "go to client briefs dashboard home list",
        onSelect: () => {
          onClose();
          onNavigate("/dashboard");
        },
      },
      {
        key: "action-nav-settings",
        group: "actions",
        label: "Go to Account & Billing",
        subtitle: "Manage profile, workspaces, and subscription plan",
        icon: CreditCard,
        keywords: "go to account billing settings profile plan workspaces",
        onSelect: () => {
          onClose();
          onNavigate("/dashboard/settings");
        },
      },
    ];

    const filteredActions = allActions.filter((item) =>
      matches(`${item.label} ${item.subtitle} ${item.keywords}`)
    );

    const filteredWorkspaces: Extract<CommandItem, { group: "workspaces" }>[] =
      workspaces
        .filter((workspace) =>
          matches(`${workspace.name} switch workspace`)
        )
        .map((workspace) => {
          const isActive = workspace.id === activeWorkspace.id;
          return {
            key: `workspace-${workspace.id}`,
            group: "workspaces",
            workspace,
            isActive,
            keywords: workspace.name,
            onSelect: () => {
              onClose();
              if (!isActive) {
                void onSelectWorkspace(workspace.id);
              }
            },
          };
        });

    const filteredBriefs: Extract<CommandItem, { group: "briefs" }>[] = briefs
      .filter((brief) =>
        matches(`${brief.title} ${brief.client_name} ${brief.category}`)
      )
      .map((brief) => ({
        key: `brief-${brief.id}`,
        group: "briefs",
        brief,
        keywords: `${brief.title} ${brief.client_name} ${brief.category}`,
        onSelect: () => {
          onClose();
          onSelectBrief(brief.id);
        },
      }));

    return {
      actions: filteredActions,
      workspaceItems: filteredWorkspaces,
      briefItems: filteredBriefs,
      flatItems: [...filteredActions, ...filteredWorkspaces, ...filteredBriefs],
    };
  }, [
    query,
    workspaces,
    activeWorkspace.id,
    briefs,
    onClose,
    onCreateNewBrief,
    onNavigate,
    onSelectWorkspace,
    onSelectBrief,
  ]);

  const clampedIndex =
    flatItems.length === 0
      ? -1
      : Math.min(Math.max(activeIndex, 0), flatItems.length - 1);

  useEffect(() => {
    if (clampedIndex < 0) return;
    const node = itemRefs.current.get(clampedIndex);
    node?.scrollIntoView({ block: "nearest" });
  }, [clampedIndex]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => {
        const nextBase = Math.min(Math.max(prev, 0), flatItems.length - 1);
        return (nextBase + 1) % flatItems.length;
      });
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => {
        const nextBase = Math.min(Math.max(prev, 0), flatItems.length - 1);
        return (nextBase - 1 + flatItems.length) % flatItems.length;
      });
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (clampedIndex >= 0 && flatItems[clampedIndex]) {
        flatItems[clampedIndex].onSelect();
      }
    }
  }

  let runningIndex = 0;

  const hasAnyResults =
    actions.length > 0 || workspaceItems.length > 0 || briefItems.length > 0;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onKeyDown={handleKeyDown}
      initial={{ opacity: 0, scale: 0.98, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, y: -6 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
      className="relative z-10 flex w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-2xl"
    >
      {/* Search Header */}
      <div className="flex items-center gap-3 border-b border-[#E4E4E7] px-4 py-3">
        <Search
          className="h-4 w-4 shrink-0 text-[#71717A]"
          strokeWidth={1.75}
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-palette-listbox"
          aria-activedescendant={
            clampedIndex >= 0 && flatItems[clampedIndex]
              ? `cmd-item-${flatItems[clampedIndex].key}`
              : undefined
          }
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          placeholder="Search actions, workspaces, or briefs..."
          className="flex-1 bg-transparent text-sm text-[#09090B] placeholder:text-[#71717A] focus:outline-none"
        />
        {isLoadingBriefs ? (
          <Loader2
            className="h-3.5 w-3.5 shrink-0 animate-spin text-[#71717A]"
            aria-label="Loading briefs"
          />
        ) : null}
        <kbd className="hidden sm:inline-flex items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#52525B]">
          Esc
        </kbd>
      </div>

      {/* Results List */}
      <div
        id="command-palette-listbox"
        role="listbox"
        aria-label="Command palette results"
        className="max-h-[min(60vh,420px)] overflow-y-auto p-2 space-y-3"
      >
        {/* Group 1: Quick Actions */}
        {actions.length > 0 ? (
          <div className="space-y-0.5">
            <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
              Quick Actions
            </p>
            {actions.map((item) => {
              const itemIndex = runningIndex++;
              const isHighlighted = clampedIndex === itemIndex;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  id={`cmd-item-${item.key}`}
                  ref={(el) => {
                    if (el) itemRefs.current.set(itemIndex, el);
                    else itemRefs.current.delete(itemIndex);
                  }}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setActiveIndex(itemIndex)}
                  onClick={item.onSelect}
                  className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    isHighlighted
                      ? "bg-[#F4F4F5] text-[#18181B]"
                      : "text-[#09090B] hover:bg-[#F4F4F5]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-white text-[#52525B]">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs sm:text-sm font-medium text-[#18181B]">
                        {item.label}
                      </p>
                      <p className="truncate text-[11px] text-[#71717A]">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  {isHighlighted ? (
                    <CornerDownLeft
                      className="h-3.5 w-3.5 shrink-0 text-[#71717A]"
                      strokeWidth={1.75}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Group 2: Switch Workspace */}
        {workspaceItems.length > 0 ? (
          <div className="space-y-0.5">
            <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
              Switch Workspace
            </p>
            {workspaceItems.map((item) => {
              const itemIndex = runningIndex++;
              const isHighlighted = clampedIndex === itemIndex;
              return (
                <button
                  key={item.key}
                  id={`cmd-item-${item.key}`}
                  ref={(el) => {
                    if (el) itemRefs.current.set(itemIndex, el);
                    else itemRefs.current.delete(itemIndex);
                  }}
                  type="button"
                  role="option"
                  disabled={isSwitchingWorkspace && !item.isActive}
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setActiveIndex(itemIndex)}
                  onClick={item.onSelect}
                  className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer disabled:opacity-60 ${
                    isHighlighted
                      ? "bg-[#F4F4F5] text-[#18181B]"
                      : "text-[#09090B] hover:bg-[#F4F4F5]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-display text-xs font-semibold ${
                        item.isActive
                          ? "border-[#18181B] bg-[#18181B] text-white"
                          : "border-[#E4E4E7] bg-white text-[#18181B]"
                      }`}
                    >
                      {getWorkspaceInitial(item.workspace.name)}
                    </span>
                    <span className="truncate text-xs sm:text-sm font-medium text-[#18181B]">
                      {item.workspace.name}
                    </span>
                  </div>

                  {item.isActive ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
                      <Check className="h-3 w-3" strokeWidth={2} />
                      Active
                    </span>
                  ) : isHighlighted ? (
                    <CornerDownLeft
                      className="h-3.5 w-3.5 shrink-0 text-[#71717A]"
                      strokeWidth={1.75}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Group 3: Jump to Brief */}
        {briefItems.length > 0 || isLoadingBriefs || loadError || !query.trim() ? (
          <div className="space-y-0.5">
            <div className="flex items-center justify-between px-2.5 py-1">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                Jump to Brief
              </p>
              {briefItems.length > 0 ? (
                <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                  {briefItems.length}
                </span>
              ) : null}
            </div>

            {isLoadingBriefs && briefs.length === 0 ? (
              <div className="flex items-center gap-2 rounded-md px-2.5 py-3 text-xs text-[#71717A]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading briefs in {activeWorkspace.name}...</span>
              </div>
            ) : loadError && briefs.length === 0 ? (
              <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>{loadError}</span>
              </div>
            ) : briefItems.length === 0 && !query.trim() ? (
              <p className="px-2.5 py-2.5 text-xs text-[#71717A]">
                No briefs in {activeWorkspace.name} yet.
              </p>
            ) : (
              briefItems.map((item) => {
                const itemIndex = runningIndex++;
                const isHighlighted = clampedIndex === itemIndex;
                return (
                  <button
                    key={item.key}
                    id={`cmd-item-${item.key}`}
                    ref={(el) => {
                      if (el) itemRefs.current.set(itemIndex, el);
                      else itemRefs.current.delete(itemIndex);
                    }}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setActiveIndex(itemIndex)}
                    onClick={item.onSelect}
                    className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      isHighlighted
                        ? "bg-[#F4F4F5] text-[#18181B]"
                        : "text-[#09090B] hover:bg-[#F4F4F5]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-white text-[#52525B]">
                        <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs sm:text-sm font-medium text-[#18181B]">
                          {item.brief.title}
                        </p>
                        <p className="truncate text-[11px] text-[#71717A]">
                          {item.brief.client_name}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline-flex rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[10px] text-[#52525B]">
                        {item.brief.category}
                      </span>
                      {isHighlighted ? (
                        <CornerDownLeft
                          className="h-3.5 w-3.5 text-[#71717A]"
                          strokeWidth={1.75}
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        ) : null}

        {!hasAnyResults && !isLoadingBriefs && query.trim() ? (
          <div className="px-4 py-8 text-center space-y-1">
            <p className="text-sm font-medium text-[#18181B]">
              No matching results
            </p>
            <p className="text-xs text-[#71717A]">
              Try searching by brief title, client, category, or workspace name.
            </p>
          </div>
        ) : null}
      </div>

      {/* Keyboard Hints Footer */}
      <div className="flex items-center justify-between gap-3 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2 text-[11px] text-[#71717A]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[#E4E4E7] bg-white px-1 py-0.5 font-mono text-[10px] text-[#52525B]">
              ↑
            </kbd>
            <kbd className="rounded border border-[#E4E4E7] bg-white px-1 py-0.5 font-mono text-[10px] text-[#52525B]">
              ↓
            </kbd>
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
              Enter
            </kbd>
            <span>Select</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <kbd className="rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
              Esc
            </kbd>
            <span>Close</span>
          </span>
        </div>

        <span className="font-mono text-[10px] text-[#71717A] tabular-nums shrink-0">
          {flatItems.length} {flatItems.length === 1 ? "item" : "items"}
        </span>
      </div>
    </motion.div>
  );
}

export default function CommandPalette({
  isOpen,
  onClose,
  ...props
}: CommandPaletteProps) {
  const [briefCache, setBriefCache] = useState<Record<string, Brief[]>>({});

  const handleBriefsLoaded = useCallback(
    (workspaceId: string, loaded: Brief[]) => {
      setBriefCache((prev) => ({
        ...prev,
        [workspaceId]: loaded,
      }));
    },
    []
  );

  return (
    <AnimatePresence>
      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
          />

          <CommandPalettePanel
            key={props.activeWorkspace.id}
            {...props}
            onClose={onClose}
            cachedBriefs={briefCache[props.activeWorkspace.id] ?? null}
            onBriefsLoaded={handleBriefsLoaded}
          />
        </div>
      ) : null}
    </AnimatePresence>
  );
}
