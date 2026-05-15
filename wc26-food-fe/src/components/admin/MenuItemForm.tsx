'use client';

import { useActionState, useState } from 'react';
import { UtensilsCrossed, CheckCircle2, ChevronDown } from 'lucide-react';
import FormInput from './FormInput';
import SubmitButton from './SubmitButton';
import { createMenuItemAction } from '@/app/admin/actions';
import type { CreateMenuItemState } from '@/app/admin/actions';

interface Vendor {
  id: string;
  name: string;
}

interface MenuItemFormProps {
  vendors: Vendor[];
}

const INITIAL_STATE: CreateMenuItemState = { success: false };

function MenuItemFormInner({
  vendors,
  onAddAnother,
}: {
  vendors: Vendor[];
  onAddAnother: () => void;
}) {
  const [state, formAction, isPending] = useActionState(
    createMenuItemAction,
    INITIAL_STATE,
  );

  if (state.success) {
    return (
      <div className="text-center py-6 space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50">
          <CheckCircle2 size={32} className="text-accent" />
        </div>
        <div>
          <p className="font-bold text-foreground text-base">Thêm món thành công!</p>
          <p className="text-sm text-muted mt-1">
            <span className="font-semibold text-foreground">{state.createdName}</span> đã được thêm vào thực đơn.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddAnother}
          className="w-full py-2.5 rounded-xl border-2 border-accent text-accent text-sm font-bold hover:bg-accent/5 active:scale-[0.98] transition-all"
        >
          Thêm món khác
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      {/* Name */}
      <FormInput
        label="Tên món"
        name="name"
        placeholder="VD: Cà phê sữa đá"
        required
        disabled={isPending}
        error={state.fieldErrors?.name}
        hint="Tối đa 50 ký tự"
      />

      {/* Price */}
      <FormInput
        label="Giá (VND)"
        name="price"
        type="number"
        placeholder="VD: 35000"
        required
        disabled={isPending}
        error={state.fieldErrors?.price}
        hint="Số nguyên, ví dụ: 35000"
        min="1"
        step="1000"
      />

      {/* Vendor select */}
      <div className="space-y-1.5">
        <label htmlFor="vendor_id" className="block text-sm font-semibold text-foreground">
          Vendor <span className="text-red-500 ml-0.5">*</span>
        </label>
        <div className="relative">
          <select
            id="vendor_id"
            name="vendor_id"
            required
            disabled={isPending}
            defaultValue=""
            className={`w-full appearance-none px-4 py-3 pr-10 rounded-xl border text-sm transition-colors bg-background
              ${state.fieldErrors?.vendor_id ? 'border-red-400 focus:ring-red-400' : 'border-border focus:ring-accent'}
              focus:outline-none focus:ring-2 focus:ring-offset-1
              disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <option value="" disabled>Chọn vendor...</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
          <ChevronDown
            size={16}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
          />
        </div>
        {state.fieldErrors?.vendor_id && (
          <p className="text-xs text-red-500 font-medium">{state.fieldErrors.vendor_id}</p>
        )}
      </div>

      {/* Image URL (optional) */}
      <FormInput
        label="Hình ảnh (URL)"
        name="image_url"
        placeholder="https://..."
        disabled={isPending}
        hint="Tuỳ chọn"
      />

      {/* Server-level error */}
      {!state.success && state.error && (
        <div className="bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
          {state.error}
        </div>
      )}

      <div className="pt-1">
        <SubmitButton
          label="Thêm Món"
          loadingLabel="Đang thêm..."
          loading={isPending}
          icon={<UtensilsCrossed size={16} />}
        />
      </div>
    </form>
  );
}

export default function MenuItemForm({ vendors }: MenuItemFormProps) {
  const [resetKey, setResetKey] = useState(0);

  return (
    <div className="bg-surface rounded-2xl border border-border/50 p-6 shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center shrink-0">
          <UtensilsCrossed size={20} className="text-accent" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">Thêm món mới</h2>
          <p className="text-xs text-muted mt-0.5">Món sẽ được kích hoạt ngay sau khi tạo</p>
        </div>
      </div>

      <MenuItemFormInner
        key={resetKey}
        vendors={vendors}
        onAddAnother={() => setResetKey((k) => k + 1)}
      />
    </div>
  );
}
