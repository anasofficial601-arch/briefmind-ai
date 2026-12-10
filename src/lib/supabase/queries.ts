import { cache } from "react";
import { io } from "next/cache";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  normalizePlanTier,
  type DashboardUser,
  type Profile,
} from "@/types/database";

export interface AuthenticatedContext {
  user: User;
  dashboardUser: DashboardUser;
  profile: Profile;
}

/**
 * Loads the authenticated Supabase user and normalized `public.profiles` row,
 * deduplicated per server request with React `cache()`.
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

    const dashboardUser: DashboardUser = {
      id: user.id,
      email: user.email ?? null,
      fullName: metadataFullName,
      workspaceName: metadataWorkspaceName,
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
      workspace_name:
        (typeof profileRow?.workspace_name === "string"
          ? profileRow.workspace_name
          : null) ??
        metadataWorkspaceName ??
        "Personal Workspace",
      plan: normalizePlanTier(profileRow?.plan),
    };

    return {
      user,
      dashboardUser,
      profile,
    };
  }
);
