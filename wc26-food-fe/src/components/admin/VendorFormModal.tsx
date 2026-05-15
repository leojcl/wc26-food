'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, Store, CheckCircle2 } from 'lucide-react';
import FormInput from './FormInput';
import SubmitButton from './SubmitButton';
import { createVendor } from '@/app/admin/actions';
import type { CreateVendorInput } from '@/app/admin/actions';

interface VendorFormModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (vendorId: string, vendorName: string) => void;
}

const PHONE_REGEX = /^0[35789]\d{8}$/;
const normalizePhone = (p: string) => p.replace(/[\s\-]/g, '');

const EMPTY_FORM: CreateVendorInput = { name: '', phone: '', address: '' };

export default function VendorFormModal({ open, onClose, onCreated }: VendorFormModalProps) {
  const [form, setForm] = useState<CreateVendorInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CreateVendorInput, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdName, setCreatedName] = useState<string | null>(null);

  const reset = useCallback(() => {
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError(null);
    setSubmitting(false);
    setCreatedName(null);
  }, []);

  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    let next = value;
    if (name === 'phone') next = value.replace(/\D/g, '').slice(0, 10);
    if (name === 'name') next = value.slice(0, 50);
    if (name === 'address') next = value.slice(0, 100);
    setForm((prev) => ({ ...prev, [name]: next }));
    if (errors[name as keyof CreateVendorInput]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const validateClient = (): boolean => {
    const next: Partial<Record<keyof CreateVendorInput, string>> = {};
    const name = form.name.trim();
    const phone = normalizePhone(form.phone.trim());
    const address = form.address.trim();

    if (!name) next.name = 'Tên bếp là bắt buộc';
    else if (name.length > 50) next.name = 'Tên tối đa 50 ký tự';

    if (!phone) next.phone = 'Số điện thoại là bắt buộc';
    else if (!PHONE_REGEX.test(phone)) next.phone = 'Số điện thoại không hợp lệ (VD: 0912345678)';

    if (!address) next.address = 'Địa chỉ là bắt buộc';
    else if (address.length > 100) next.address = 'Địa chỉ tối đa 100 ký tự';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateClient()) return;

    setSubmitting(true);
    setSubmitError(null);

    const result = await createVendor(form);

    if (!result.success) {
      if (result.fieldErrors) setErrors(result.fieldErrors);
      else setSubmitError(result.error ?? 'Đã có lỗi xảy ra');
      setSubmitting(false);
      return;
    }

    setCreatedName(form.name.trim());
    onCreated?.(result.vendorId!, form.name.trim());
    setSubmitting(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vendor-modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-md bg-surface rounded-2xl shadow-2xl border border-border/50 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
              <Store size={16} className="text-accent" />
            </div>
            <h2 id="vendor-modal-title" className="text-base font-bold text-foreground">
              Tạo Vendor mới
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

        {/* Body */}
        <div className="px-5 py-5">
          {createdName ? (
            /* ── Success State ── */
            <div className="text-center py-4 space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50">
                <CheckCircle2 size={32} className="text-accent" />
              </div>
              <div>
                <p className="font-bold text-foreground text-base">Tạo vendor thành công!</p>
                <p className="text-sm text-muted mt-1">
                  <span className="font-semibold text-foreground">{createdName}</span> đã được thêm vào hệ thống.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={reset}
                  className="w-full py-2.5 rounded-xl border-2 border-accent text-accent text-sm font-bold hover:bg-accent/5 active:scale-[0.98] transition-all"
                >
                  Tạo vendor khác
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl text-sm font-medium text-muted hover:text-foreground transition-colors"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : (
            /* ── Form ── */
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormInput
                label="Tên bếp / vendor"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="VD: Bếp Việt Nam"
                required
                disabled={submitting}
                error={errors.name}
                hint={`${form.name.length}/50 ký tự`}
              />

              <FormInput
                label="Số điện thoại"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="0912 345 678"
                required
                disabled={submitting}
                error={errors.phone}
              />

              <FormInput
                label="Địa chỉ"
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="VD: 123 Nguyễn Huệ, Q.1, TP.HCM"
                required
                disabled={submitting}
                error={errors.address}
                hint={`${form.address.length}/100 ký tự`}
              />

              {submitError && (
                <div className="bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
                  {submitError}
                </div>
              )}

              <div className="pt-1">
                <SubmitButton
                  label="Tạo Vendor"
                  loadingLabel="Đang tạo..."
                  loading={submitting}
                  icon={<Store size={16} />}
                />
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
