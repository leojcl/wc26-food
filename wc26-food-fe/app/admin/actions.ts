'use server';

import { createSupabaseServerClient } from '@/src/lib/supabaseServer';

export async function toggleVendorIsOpen(
  vendorId: string,
  newIsOpen: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: 'Không xác thực được người dùng.' };
    }

    const role = user.app_metadata?.role as string | undefined;
    const referenceId = user.app_metadata?.reference_id as string | undefined;

    if (role !== 'food_vendor') {
      return { success: false, error: 'Không có quyền thực hiện thao tác này.' };
    }

    if (referenceId !== vendorId) {
      return { success: false, error: 'Không có quyền cập nhật bếp này.' };
    }

    const { error: updateError } = await supabase
      .from('vendors')
      .update({ is_open: newIsOpen })
      .eq('id', vendorId);

    if (updateError) {
      return { success: false, error: 'Cập nhật trạng thái thất bại. Vui lòng thử lại.' };
    }

    return { success: true };
  } catch {
    return { success: false, error: 'Lỗi máy chủ. Vui lòng thử lại.' };
  }
}
