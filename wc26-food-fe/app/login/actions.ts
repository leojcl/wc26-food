'use server';

import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/src/lib/supabaseServer';

export async function login(formData: FormData) {
  const supabase = await createSupabaseServerClient();

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: formData.get('email') as string,
      password: formData.get('password') as string,
    });

    if (error || !data.user) {
      redirect('/login?error=invalid_credentials');
    }

    const role = data.user.app_metadata?.role as string | undefined;

    if (!role) {
      // Do not leave a live session behind for an account that has no access
      await supabase.auth.signOut();
      redirect('/login?error=no_role');
    }

    if (role === 'cafe_owner') redirect('/cafe-dashboard');
    redirect('/admin');
  } catch (err) {
    // redirect() throws internally — must re-throw so Next.js can handle it
    if ((err as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw err;
    redirect('/login?error=connection');
  }
}

export async function logout() {
  const supabase = await createSupabaseServerClient();
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore sign-out errors — still redirect to login
  }
  redirect('/login');
}
