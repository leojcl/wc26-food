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
  const authClient = await createSupabaseServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user || user.app_metadata?.role !== 'admin') {
    return { success: false, error: 'Unauthorized' };
  }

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

function isAllowedImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const storage = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
    return (
      url.protocol === 'https:' &&
      url.host === storage.host &&
      url.pathname.startsWith('/storage/v1/object/public/')
    );
  } catch {
    return false;
  }
}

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
  const authClient = await createSupabaseServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user || user.app_metadata?.role !== 'admin') {
    return { success: false, error: 'Unauthorized' };
  }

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
  else if (!UUID_REGEX.test(vendor_id)) fieldErrors.vendor_id = 'Vendor không hợp lệ';

  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors };
  }

  // next/image throws on hosts it does not know, which would break the menu for every customer
  if (image_url && !isAllowedImageUrl(image_url)) {
    return { success: false, error: 'Ảnh phải là URL công khai từ Supabase Storage của dự án.' };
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

// ── User Role Assignment ──────────────────────────────────────────────────────

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ROLES = ['cafe_owner', 'food_vendor'] as const;
type AssignableRole = (typeof VALID_ROLES)[number];
type UserRoleField = 'user_id' | 'role' | 'reference_id';

export interface AssignUserRoleState {
  success: boolean;
  error?: string;
  fieldErrors?: Partial<Record<UserRoleField, string>>;
}

export async function assignUserRole(
  _prevState: AssignUserRoleState,
  formData: FormData,
): Promise<AssignUserRoleState> {
  const authClient = await createSupabaseServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user || user.app_metadata?.role !== 'admin') {
    return { success: false, error: 'Unauthorized' };
  }

  const user_id = (formData.get('user_id') as string ?? '').trim();
  const role = (formData.get('role') as string ?? '').trim();
  const reference_id = (formData.get('reference_id') as string ?? '').trim();

  const fieldErrors: Partial<Record<UserRoleField, string>> = {};

  if (!user_id) fieldErrors.user_id = 'User ID là bắt buộc';
  else if (!UUID_REGEX.test(user_id)) fieldErrors.user_id = 'User ID không đúng định dạng UUID';

  if (!role) fieldErrors.role = 'Vai trò là bắt buộc';
  else if (!VALID_ROLES.includes(role as AssignableRole)) fieldErrors.role = 'Vai trò không hợp lệ';

  if (!reference_id) fieldErrors.reference_id = 'Vui lòng chọn quán / bếp';
  else if (!UUID_REGEX.test(reference_id)) fieldErrors.reference_id = 'reference_id không hợp lệ';

  if (Object.keys(fieldErrors).length > 0) return { success: false, fieldErrors };

  try {
    const supabase = createSupabaseAdminClient();

    const { error } = await supabase
      .from('user_roles')
      .upsert({ user_id, role, reference_id }, { onConflict: 'user_id' });

    if (error) {
      return { success: false, error: 'Phân quyền thất bại. Vui lòng thử lại.' };
    }

    return { success: true };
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
