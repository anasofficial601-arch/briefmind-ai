"use client";

import { createContext, useContext } from "react";
import type { Brief, BriefAiModel } from "@/types/database";

export interface BriefTemplatePrefill {
  title: string;
  clientName: string;
  category: string;
  tone: string;
  goal: string;
}

interface DashboardContextValue {
  openNewBriefModal: (prefill?: BriefTemplatePrefill) => void;
  openCreateWorkspaceModal: () => void;
  registerBriefCreatedHandler: (
    handler: (brief: Brief, aiModel?: BriefAiModel) => void
  ) => () => void;
  registerOpenBriefHandler: (handler: (briefId: string) => void) => () => void;
}

const DashboardContext = createContext<DashboardContextValue>({
  openNewBriefModal: () => {},
  openCreateWorkspaceModal: () => {},
  registerBriefCreatedHandler: () => () => {},
  registerOpenBriefHandler: () => () => {},
});

export function DashboardProvider({
  value,
  children,
}: {
  value: DashboardContextValue;
  children: React.ReactNode;
}) {
  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  return useContext(DashboardContext);
}
