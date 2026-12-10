import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

const AUTH_CACHE_HEADER_KEYS = ["cache-control", "expires", "pragma"] as const;

function buildRedirectResponse(
  request: NextRequest,
  destinationPathname: string,
  sourceResponse?: NextResponse
) {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = destinationPathname;
  redirectUrl.search = "";

  const redirectResponse = NextResponse.redirect(redirectUrl);

  if (sourceResponse) {
    sourceResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });

    AUTH_CACHE_HEADER_KEYS.forEach((headerName) => {
      const value = sourceResponse.headers.get(headerName);
      if (value) {
        redirectResponse.headers.set(headerName, value);
      }
    });
  }

  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDashboardRoute =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isLoginOrRoot = pathname === "/login" || pathname === "/";

  const env = getSupabaseEnv();
  if (!env) {
    if (isDashboardRoute) {
      return buildRedirectResponse(request, "/login");
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });

        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // Always refresh/validate session via getUser() on matched requests.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isDashboardRoute) {
    return buildRedirectResponse(request, "/login", supabaseResponse);
  }

  if (user && isLoginOrRoot) {
    return buildRedirectResponse(request, "/dashboard", supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
