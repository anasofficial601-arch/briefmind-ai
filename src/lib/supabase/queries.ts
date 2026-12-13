import { cache } from "react";
import { io } from "next/cache";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  normalizePlanTier,
  normalizeWorkspaceRow,
  type DashboardUser,
  type Profile,
  type Workspace,
} from "@/types/database";

export interface AuthenticatedContext {
  user: User;
  dashboardUser: DashboardUser;
  profile: Profile;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
}

/**
 * Ensures the user has at least one row in `public.workspaces` and returns
 * their ordered workspaces plus the active workspace.
 */
export async function resolveUserWorkspaces(
  supabase: SupabaseClient,
  userId: string,
  preferredWorkspaceId: string | null,
  fallbackWorkspaceName: string
): Promise<{ workspaces: Workspace[]; activeWorkspace: Workspace }> {
  const { data: workspaceRows } = await supabase
    .from("workspaces")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  let workspaces = Array.isArray(workspaceRows)
    ? workspaceRows.map((row) =>
        normalizeWorkspaceRow(row as Record<string, unknown>)
      )
    : [];

  if (workspaces.length === 0) {
    const cleanName = fallbackWorkspaceName.trim() || "Personal Workspace";
    const { data: createdRow } = await supabase
      .from("workspaces")
      .insert({ user_id: userId, name: cleanName })
      .select("*")
      .single();

    if (createdRow && typeof createdRow === "object") {
      const createdWorkspace = normalizeWorkspaceRow(
        createdRow as Record<string, unknown>
      );
      workspaces = [createdWorkspace];

      await supabase
        .from("profiles")
        .update({
          active_workspace_id: createdWorkspace.id,
          workspace_name: createdWorkspace.name,
        })
        .eq("id", userId);
    } else {
      const synthetic: Workspace = {
        id: userId,
        user_id: userId,
        name: cleanName,
        created_at: new Date().toISOString(),
        updated_at: null,
      };
      return { workspaces: [synthetic], activeWorkspace: synthetic };
    }
  }

  const activeWorkspace =
    workspaces.find((w) => w.id === preferredWorkspaceId) ?? workspaces[0];

  if (preferredWorkspaceId !== activeWorkspace.id) {
    await supabase
      .from("profiles")
      .update({
        active_workspace_id: activeWorkspace.id,
        workspace_name: activeWorkspace.name,
      })
      .eq("id", userId);
  }

  return { workspaces, activeWorkspace };
}

/**
 * Loads the authenticated Supabase user, normalized `public.profiles` row,
 * and all `public.workspaces` rows deduplicated per server request with React `cache()`.
 */
export const getAuthenticatedUserAndProfile = cache(
  async (): Promise<AuthenticatedContext | null> => {
    await io();

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return null;
    }

    let profileRow: Record<string, unknown> | null = null;
    try {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (data && typeof data === "object") {
        profileRow = data as Record<string, unknown>;
      }
    } catch {
      profileRow = null;
    }

    const metadataFullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null;
    const metadataWorkspaceName =
      typeof user.user_metadata?.workspace_name === "string"
        ? user.user_metadata.workspace_name
        : null;

    const fallbackWorkspaceName =
      (typeof profileRow?.workspace_name === "string"
        ? profileRow.workspace_name
        : null) ??
      metadataWorkspaceName ??
      "Personal Workspace";

    const preferredWorkspaceId =
      typeof profileRow?.active_workspace_id === "string"
        ? profileRow.active_workspace_id
        : null;

    const { workspaces, activeWorkspace } = await resolveUserWorkspaces(
      supabase,
      user.id,
      preferredWorkspaceId,
      fallbackWorkspaceName
    );

    const dashboardUser: DashboardUser = {
      id: user.id,
      email: user.email ?? null,
      fullName: metadataFullName,
      workspaceName: activeWorkspace.name,
    };

    const profile: Profile = {
      id: user.id,
      email:
        (typeof profileRow?.email === "string" ? profileRow.email : null) ??
        user.email ??
        null,
      full_name:
        (typeof profileRow?.full_name === "string"
          ? profileRow.full_name
          : null) ?? metadataFullName,
      workspace_name: activeWorkspace.name,
      active_workspace_id: activeWorkspace.id,
      plan: normalizePlanTier(profileRow?.plan),
    };

    return {
      user,
      dashboardUser,
      profile,
      workspaces,
      activeWorkspace,
    };
  }
);
