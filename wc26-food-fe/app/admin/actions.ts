'use server';

import { createSupabaseServerClient } from '@/src/lib/supabaseServer';
import { createSupabaseAdminClient } from '@/src/lib/supabaseAdmin';

// ── Shared validation constants ─────────────────────────────────────────────
const PHONE_REGEX = /^0[35789]\d{8}$/;
const normalizePhone = (p: string) => p.replace(/[\s\-]/g, '');

export interface CreateVendorInput {
  name: string;
  phone: string;
  address: string;
}

export interface CreateVendorResult {
  success: boolean;
  vendorId?: string;
  error?: string;
  fieldErrors?: Partial<Record<keyof CreateVendorInput, string>>;
}

export async function createVendor(input: CreateVendorInput): Promise<CreateVendorResult> {
  const fieldErrors: Partial<Record<keyof CreateVendorInput, string>> = {};

  const name = input.name.trim();
  const phone = normalizePhone(input.phone.trim());
  const address = input.address.trim();

  if (!name) fieldErrors.name = 'Tên bếp là bắt buộc';
  else if (name.length > 50) fieldErrors.name = 'Tên tối đa 50 ký tự';

  if (!phone) fieldErrors.phone = 'Số điện thoại là bắt buộc';
  else if (!PHONE_REGEX.test(phone)) fieldErrors.phone = 'Số điện thoại không hợp lệ (VD: 0912345678)';

  if (!address) fieldErrors.address = 'Địa chỉ là bắt buộc';
  else if (address.length > 100) fieldErrors.address = 'Địa chỉ tối đa 100 ký tự';

  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors };
  }

  try {
    const supabase = createSupabaseAdminClient();

    const { data, error } = await supabase
      .from('vendors')
      .insert({ name, phone, address })
      .select('id')
      .single();

    if (error || !data) {
      return { success: false, error: 'Tạo vendor thất bại. Vui lòng thử lại.' };
    }

    return { success: true, vendorId: data.id };
  } catch {
    return { success: false, error: 'Lỗi máy chủ. Vui lòng thử lại.' };
  }
}

// ── Menu Item ────────────────────────────────────────────────────────────────

type MenuItemField = 'name' | 'price' | 'vendor_id';

export interface CreateMenuItemState {
  success: boolean;
  error?: string;
  fieldErrors?: Partial<Record<MenuItemField, string>>;
  createdId?: string;
  createdName?: string;
}

export async function createMenuItemAction(
  _prevState: CreateMenuItemState,
  formData: FormData,
): Promise<CreateMenuItemState> {
  const name = (formData.get('name') as string ?? '').trim();
  const priceRaw = (formData.get('price') as string ?? '').trim();
  const vendor_id = (formData.get('vendor_id') as string ?? '').trim();
  const image_url = (formData.get('image_url') as string ?? '').trim() || null;

  const fieldErrors: Partial<Record<MenuItemField, string>> = {};

  if (!name) fieldErrors.name = 'Tên món là bắt buộc';
  else if (name.length > 50) fieldErrors.name = 'Tên tối đa 50 ký tự';

  const price = Number(priceRaw);
  if (!priceRaw) fieldErrors.price = 'Giá là bắt buộc';
  else if (isNaN(price) || price <= 0) fieldErrors.price = 'Giá phải là số dương';
  else if (!Number.isInteger(price)) fieldErrors.price = 'Giá phải là số nguyên (VND)';

  if (!vendor_id) fieldErrors.vendor_id = 'Vui lòng chọn vendor';

  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors };
  }

  try {
    const supabase = createSupabaseAdminClient();

    const { data, error } = await supabase
      .from('menu_items')
      .insert({ name, price, vendor_id, image_url, status: 'ACTIVE' })
      .select('id')
      .single();

    if (error || !data) {
      return { success: false, error: 'Thêm món thất bại. Vui lòng thử lại.' };
    }

    return { success: true, createdId: data.id, createdName: name };
  } catch {
    return { success: false, error: 'Lỗi máy chủ. Vui lòng thử lại.' };
  }
}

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
