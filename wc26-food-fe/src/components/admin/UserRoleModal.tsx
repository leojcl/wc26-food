'use client';

import { useActionState, useState, useEffect, useCallback } from 'react';
import { useFormStatus } from 'react-dom';
import { X, UserCog, ChevronDown, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '@/src/lib/supabaseClient';
import { assignUserRole } from '@/app/admin/actions';
import type { AssignUserRoleState } from '@/app/admin/actions';

// ── Types ─────────────────────────────────────────────────────────────────────

type Role = 'cafe_owner' | 'food_vendor';
interface RefOption { id: string; name: string }

// ── Submit button — must live inside <form> to use useFormStatus ──────────────

function FormSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-accent text-white text-base font-bold
        hover:bg-accent-hover active:scale-[0.98] transition-all
        disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100
        shadow-lg shadow-accent/20"
    >
      {pending ? (
        <>
          <Loader2 size={18} className="animate-spin" />
          <span>Đang lưu...</span>
        </>
      ) : (
        <span>Phân Quyền</span>
      )}
    </button>
  );
}

// ── Field-level error helper ───────────────────────────────────────────────────

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-xs text-red-500 font-medium mt-1">{msg}</p>;
}

// ── Select shared styles ───────────────────────────────────────────────────────

function selectClass(hasError?: string) {
  return `w-full appearance-none px-4 py-3 pr-10 rounded-xl border text-sm transition-colors bg-background
    ${hasError ? 'border-red-400 focus:ring-red-400' : 'border-border focus:ring-accent'}
    focus:outline-none focus:ring-2 focus:ring-offset-1
    disabled:opacity-50 disabled:cursor-not-allowed`;
}

// ── Inner form (remounted on reset via key) ───────────────────────────────────

const INITIAL_STATE: AssignUserRoleState = { success: false };

function UserRoleFormInner({ onSuccess }: { onSuccess: () => void }) {
  const [state, formAction] = useActionState(assignUserRole, INITIAL_STATE);

  const [role, setRole] = useState<Role>('cafe_owner');
  const [refOptions, setRefOptions] = useState<RefOption[]>([]);
  const [refLoading, setRefLoading] = useState(false);

  const fetchRefOptions = useCallback(async (selectedRole: Role) => {
    setRefOptions([]);
    setRefLoading(true);
    const table = selectedRole === 'cafe_owner' ? 'cafes' : 'vendors';
    const { data } = await supabase.from(table).select('id, name').order('name');
    setRefOptions(data ?? []);
    setRefLoading(false);
  }, []);

  useEffect(() => {
    fetchRefOptions(role);
  }, [role, fetchRefOptions]);

  useEffect(() => {
    if (state.success) onSuccess();
  }, [state.success, onSuccess]);

  return (
    <form action={formAction} noValidate className="space-y-4">
      {/* User ID */}
      <div className="space-y-1.5">
        <label htmlFor="user_id" className="block text-sm font-semibold text-foreground">
          Supabase User ID <span className="text-red-500">*</span>
        </label>
        <input
          id="user_id"
          name="user_id"
          type="text"
          placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
          required
          className={`w-full px-4 py-3 rounded-xl border text-sm font-mono transition-colors bg-background
            ${state.fieldErrors?.user_id ? 'border-red-400 focus:ring-red-400' : 'border-border focus:ring-accent'}
            focus:outline-none focus:ring-2 focus:ring-offset-1
            placeholder:text-muted/50 placeholder:font-sans`}
        />
        <FieldError msg={state.fieldErrors?.user_id} />
      </div>

      {/* Role */}
      <div className="space-y-1.5">
        <label htmlFor="role" className="block text-sm font-semibold text-foreground">
          Vai trò <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <select
            id="role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className={selectClass(state.fieldErrors?.role)}
          >
            <option value="cafe_owner">cafe_owner — Chủ quán</option>
            <option value="food_vendor">food_vendor — Nhà bếp</option>
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
        </div>
        <FieldError msg={state.fieldErrors?.role} />
      </div>

      {/* Reference ID — dynamic */}
      <div className="space-y-1.5">
        <label htmlFor="reference_id" className="block text-sm font-semibold text-foreground">
          {role === 'cafe_owner' ? 'Quán cafe' : 'Bếp / Vendor'}{' '}
          <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          {refLoading ? (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-border bg-background text-sm text-muted">
              <Loader2 size={14} className="animate-spin" />
              Đang tải...
            </div>
          ) : (
            <>
              <select
                id="reference_id"
                name="reference_id"
                required
                defaultValue=""
                key={role}
                className={selectClass(state.fieldErrors?.reference_id)}
              >
                <option value="" disabled>
                  {refOptions.length === 0
                    ? `Không có ${role === 'cafe_owner' ? 'quán' : 'bếp'} nào`
                    : `Chọn ${role === 'cafe_owner' ? 'quán' : 'bếp'}...`}
                </option>
                {refOptions.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
            </>
          )}
        </div>
        <FieldError msg={state.fieldErrors?.reference_id} />
      </div>

      {/* Server error */}
      {state.error && (
        <div className="flex items-center gap-2 bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
          <AlertCircle size={16} className="shrink-0" />
          {state.error}
        </div>
      )}

      <div className="pt-1">
        <FormSubmitButton />
      </div>
    </form>
  );
}

// ── Modal shell ───────────────────────────────────────────────────────────────

interface UserRoleModalProps {
  open: boolean;
  onClose: () => void;
}

export default function UserRoleModal({ open, onClose }: UserRoleModalProps) {
  const [resetKey, setResetKey] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (!open) { setShowSuccess(false); }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSuccess = useCallback(() => {
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      setResetKey((k) => k + 1);
    }, 2000);
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-role-modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-md bg-surface rounded-2xl shadow-2xl border border-border/50 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
              <UserCog size={16} className="text-accent" />
            </div>
            <h2 id="user-role-modal-title" className="text-base font-bold text-foreground">
              Phân quyền người dùng
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors active:scale-95"
            aria-label="Đóng"
          >
            <X size={18} className="text-muted" />
          </button>
        </div>

        {/* Success banner */}
        {showSuccess && (
          <div className="flex items-center gap-2.5 bg-green-50 border-b border-green-100 px-5 py-3 text-green-700 text-sm font-medium">
            <CheckCircle2 size={16} className="shrink-0" />
            Phân quyền thành công! Form đang được reset...
          </div>
        )}

        {/* Body */}
        <div className="px-5 py-5">
          <UserRoleFormInner key={resetKey} onSuccess={handleSuccess} />
        </div>
      </div>
    </div>
  );
}
