import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const DASHBOARD_BY_ROLE: Record<string, string> = {
  admin: '/admin',
  food_vendor: '/admin',
  cafe_owner: '/cafe-dashboard',
};

/**
 * Route guard for the staff dashboards. This is a UX layer: the actual data
 * boundary is Row Level Security plus the checks in Server Actions and Edge Functions.
 */
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          // Rebuild the response so refreshed tokens reach Server Components too
          res = NextResponse.next({ request: req });
          cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );

  // Redirects must carry any refreshed auth cookies, or the session is lost
  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, req.url));
    res.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  // getUser() validates the token with the auth server (getSession() does not)
  const { data: { user } } = await supabase.auth.getUser();

  const role = user?.app_metadata?.role as string | undefined;
  const dashboard = role ? DASHBOARD_BY_ROLE[role] : undefined;
  const pathname = req.nextUrl.pathname;

  if (pathname === '/login') {
    return dashboard ? redirectTo(dashboard) : res;
  }

  // Deny by default: signed-out users and accounts without a known role
  if (!user) return redirectTo('/login');
  if (!dashboard) return redirectTo('/login?error=no_role');

  // Each role may only open its own dashboard
  const isOwnDashboard = pathname === dashboard || pathname.startsWith(`${dashboard}/`);
  return isOwnDashboard ? res : redirectTo(dashboard);
}

export const config = {
  matcher: ['/admin/:path*', '/cafe-dashboard/:path*', '/login'],
};
