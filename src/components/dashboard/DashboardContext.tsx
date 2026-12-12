"use client";

import { createContext, useContext } from "react";
import type { Brief, BriefAiModel } from "@/types/database";

interface DashboardContextValue {
  openNewBriefModal: () => void;
  registerBriefCreatedHandler: (
    handler: (brief: Brief, aiModel?: BriefAiModel) => void
  ) => () => void;
}

const DashboardContext = createContext<DashboardContextValue>({
  openNewBriefModal: () => {},
  registerBriefCreatedHandler: () => () => {},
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
