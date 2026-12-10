import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function RootAuthRedirect(): Promise<never> {
  await connection();

  let isAuthenticated = false;

  if (getSupabaseEnv()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isAuthenticated = Boolean(user);
    } catch {
      isAuthenticated = false;
    }
  }

  return redirect(isAuthenticated ? "/dashboard" : "/login");
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <RootAuthRedirect />
    </Suspense>
  );
}
