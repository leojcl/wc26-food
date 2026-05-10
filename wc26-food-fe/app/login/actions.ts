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
      redirect('/login?error=' + encodeURIComponent('Email hoặc mật khẩu không đúng'));
    }

    const role = data.user.app_metadata?.role as string | undefined;

    if (!role) {
      redirect('/login?error=' + encodeURIComponent('Tài khoản chưa được cấp quyền. Liên hệ Admin.'));
    }

    if (role === 'cafe_owner') redirect('/cafe-dashboard');
    redirect('/admin');
  } catch (err) {
    // redirect() throws internally — must re-throw so Next.js can handle it
    if ((err as { digest?: string })?.digest?.startsWith('NEXT_REDIRECT')) throw err;
    redirect('/login?error=' + encodeURIComponent('Lỗi kết nối. Vui lòng thử lại.'));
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
