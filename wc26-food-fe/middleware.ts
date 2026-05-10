import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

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
          cookiesToSet.forEach(({ name, value, options }) => {
            req.cookies.set(name, value);
            res.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // getUser() validates the token server-side (more secure than getSession)
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  const role = user?.app_metadata?.role as string | undefined;
  const pathname = req.nextUrl.pathname;

  // Unauthenticated → /login
  if (!user && pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  // Already authenticated on /login → redirect to role dashboard
  if (user && pathname === '/login') {
    const dest = role === 'cafe_owner' ? '/cafe-dashboard' : '/admin';
    return NextResponse.redirect(new URL(dest, req.url));
  }

  // cafe_owner must not access /admin
  if (user && role === 'cafe_owner' && pathname.startsWith('/admin')) {
    return NextResponse.redirect(new URL('/cafe-dashboard', req.url));
  }

  // non-cafe_owner must not access /cafe-dashboard
  if (user && role !== 'cafe_owner' && pathname.startsWith('/cafe-dashboard')) {
    return NextResponse.redirect(new URL('/admin', req.url));
  }

  return res;
}

export const config = {
  matcher: ['/admin/:path*', '/cafe-dashboard/:path*', '/login'],
};
