'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import { ArrowLeft, QrCode } from 'lucide-react';
import FormInput from '@/src/components/admin/FormInput';
import SubmitButton from '@/src/components/admin/SubmitButton';
import QRPreviewCard from '@/src/components/admin/QRPreviewCard';

// const BASE_URL = 'http://192.168.1.253:3000';
const BASE_URL = 'https://shrubbery-backroom-scraggly.ngrok-free.dev';

interface CafeForm {
  name: string;
  slug: string;
  location: string;
  revenue_share: string;
}

interface CreatedCafe {
  name: string;
  slug: string;
  location: string;
}

export default function AdminQRPage() {
  const router = useRouter();

  const [form, setForm] = useState<CafeForm>({
    name: '',
    slug: '',
    location: '',
    revenue_share: '10',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CafeForm, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdCafe, setCreatedCafe] = useState<CreatedCafe | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    // Clear field error on change
    if (errors[name as keyof CafeForm]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const autoSlug = () => {
    if (!form.slug && form.name) {
      const slug = form.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      setForm((prev) => ({ ...prev, slug }));
    }
  };

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof CafeForm, string>> = {};

    if (!form.name.trim()) newErrors.name = 'Tên quán là bắt buộc';
    if (!form.slug.trim()) {
      newErrors.slug = 'Slug là bắt buộc';
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
      newErrors.slug = 'Slug chỉ chứa chữ thường, số và dấu gạch ngang';
    }
    if (!form.location.trim()) newErrors.location = 'Địa chỉ là bắt buộc';

    const share = parseFloat(form.revenue_share);
    if (isNaN(share) || share < 0 || share > 100) {
      newErrors.revenue_share = 'Phần trăm doanh thu phải từ 0–100';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      // Check slug uniqueness
      const { data: existing } = await supabase
        .from('cafes')
        .select('id')
        .eq('slug', form.slug.trim())
        .maybeSingle();

      if (existing) {
        setErrors({ slug: 'Slug này đã tồn tại, vui lòng chọn slug khác' });
        setSubmitting(false);
        return;
      }

      // Insert cafe
      const { data: cafe, error: insertError } = await supabase
        .from('cafes')
        .insert({
          name: form.name.trim(),
          slug: form.slug.trim(),
          location: form.location.trim(),
          revenue_share: parseFloat(form.revenue_share),
        })
        .select('name, slug, location')
        .single();

      if (insertError || !cafe) {
        throw new Error(insertError?.message || 'Tạo quán thất bại');
      }

      setCreatedCafe(cafe);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Đã có lỗi xảy ra');
    }

    setSubmitting(false);
  };

  const handleCreateAnother = () => {
    setCreatedCafe(null);
    setForm({ name: '', slug: '', location: '', revenue_share: '10' });
    setErrors({});
    setSubmitError(null);
  };

  const qrUrl = createdCafe ? `${BASE_URL}/cafe/${createdCafe.slug}` : '';

  return (
    <div className="min-h-dvh bg-background">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-surface border-b border-border">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.push('/admin')}
            className="p-2 -ml-2 rounded-xl hover:bg-gray-100 transition-colors"
            aria-label="Quay lại"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <QrCode size={20} className="text-accent" />
            <h1 className="text-lg font-bold">Tạo QR Cafe</h1>
          </div>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 py-6">
        {createdCafe ? (
          /* ─── Success: QR Preview ─── */
          <div className="bg-surface rounded-2xl border border-border/50 p-6 shadow-sm space-y-6">
            <QRPreviewCard
              cafeName={createdCafe.name}
              cafeLocation={createdCafe.location}
              cafeSlug={createdCafe.slug}
              qrUrl={qrUrl}
            />

            <div className="pt-2 flex flex-col gap-3">
              <button
                onClick={handleCreateAnother}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl
                  border-2 border-accent text-accent text-sm font-bold
                  hover:bg-accent/5 active:scale-[0.98] transition-all"
              >
                <QrCode size={16} />
                Tạo QR cho quán khác
              </button>
              <button
                onClick={() => router.push('/admin')}
                className="w-full text-sm text-muted font-medium py-2 hover:text-foreground transition-colors"
              >
                ← Quay lại Quản lý đơn hàng
              </button>
            </div>
          </div>
        ) : (
          /* ─── Form: Create Cafe ─── */
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-surface rounded-2xl border border-border/50 p-6 shadow-sm space-y-5">
              <div className="text-center pb-2">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-50 mb-3">
                  <QrCode size={28} className="text-green-600" />
                </div>
                <h2 className="text-lg font-bold text-foreground">Thông tin quán</h2>
                <p className="text-sm text-muted mt-1">Nhập thông tin để tạo mã QR cho quán</p>
              </div>

              <FormInput
                label="Tên quán"
                name="name"
                value={form.name}
                onChange={handleChange}
                onBlur={autoSlug}
                placeholder="Ví dụ: Tohi Coffee"
                required
                disabled={submitting}
                error={errors.name}
              />

              <FormInput
                label="Slug (URL)"
                name="slug"
                value={form.slug}
                onChange={handleChange}
                placeholder="Ví dụ: tohi-coffee"
                required
                disabled={submitting}
                error={errors.slug}
                hint="Dùng trong URL, chỉ chữ thường và dấu gạch ngang"
              />

              <FormInput
                label="Địa chỉ"
                name="location"
                value={form.location}
                onChange={handleChange}
                placeholder="Ví dụ: 123 Nguyễn Huệ, Q.1, TP.HCM"
                required
                disabled={submitting}
                error={errors.location}
              />

              <FormInput
                label="Phần trăm doanh thu (%)"
                name="revenue_share"
                type="number"
                value={form.revenue_share}
                onChange={handleChange}
                placeholder="10"
                disabled={submitting}
                error={errors.revenue_share}
                step="0.1"
                min="0"
                hint="Tỷ lệ chia sẻ doanh thu với quán"
              />
            </div>

            {submitError && (
              <div className="bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
                {submitError}
              </div>
            )}

            <SubmitButton
              label="Tạo QR"
              loadingLabel="Đang tạo..."
              loading={submitting}
              icon={<QrCode size={18} />}
            />
          </form>
        )}
      </div>
    </div>
  );
}
