'use client';

import { useEffect, useState, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import { useCartStore } from '@/src/store/cartStore';
import { ArrowLeft, Minus, Plus, Trash2, Loader2 } from 'lucide-react';
import GeoCheckButton from '@/src/components/GeoCheckButton';
import { isOrderingOpen } from '@/src/lib/isOrderingOpen';

function CheckoutContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const tableFromUrl = searchParams.get('table') || '';

  const { items, updateQuantity, removeItem, getTotalPrice, clearCart } = useCartStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tableNumber, setTableNumber] = useState(tableFromUrl);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cafeId, setCafeId] = useState<string | null>(null);
  const [cafeLat, setCafeLat] = useState<number | null>(null);
  const [cafeLng, setCafeLng] = useState<number | null>(null);
  const [orderingOpen] = useState<boolean>(() => isOrderingOpen());

  const totalPrice = getTotalPrice();

  useEffect(() => {
    if (!slug) return;
    supabase
      .from('cafes')
      .select('id, lat, lng')
      .eq('slug', slug)
      .single()
      .then(({ data }) => {
        if (data) {
          setCafeId(data.id);
          setCafeLat(data.lat ?? null);
          setCafeLng(data.lng ?? null);
        }
      });
  }, [slug]);

  if (!slug) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <div className="text-6xl mb-4">😕</div>
        <h1 className="text-xl font-bold mb-2">Link không hợp lệ</h1>
        <p className="text-muted">Vui lòng quét lại mã QR</p>
      </div>
    );
  }

  const PHONE_REGEX = /^0[35789]\d{8}$/;
  const normalizePhone = (p: string) => p.replace(/[\s\-]/g, '');

  const validateForm = (): boolean => {
    if (!name.trim() || !phone.trim() || !tableNumber.trim()) {
      setError('Vui lòng điền đầy đủ thông tin bắt buộc nha!');
      return false;
    }
    if (!PHONE_REGEX.test(normalizePhone(phone))) {
      setError('Số điện thoại không hợp lệ (VD: 0912345678)');
      return false;
    }
    setError(null);
    return true;
  };

  const placeOrder = async (coords?: { lat: number; lng: number }) => {
    if (items.length === 0) return;
    if (!cafeId) {
      setError('Đang tải thông tin quán. Vui lòng thử lại...');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('create-order', {
        body: {
          name: name.trim(),
          phone: normalizePhone(phone),
          cafeId,
          tableNumber: tableNumber.trim(),
          items: items.map((item) => ({
            menuItemId: item.menu_item_id,
            quantity: item.quantity,
          })),
          note: note.trim() || undefined,
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        },
      });

      const result = data as { success?: boolean; orderId?: string; error?: string } | null;

      if (fnError) throw new Error(result?.error || fnError.message || 'Đặt hàng thất bại');

      // const result = data as { success: boolean; orderId?: string; error?: string };

      if (!result?.success) {
        throw new Error(result?.error || 'Đặt hàng thất bại');
      }

      clearCart();
      const successParams = new URLSearchParams({ order: result.orderId! });
      if (tableFromUrl) successParams.set('table', tableFromUrl);
      router.push(`/cafe/${slug}/success?${successParams.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đã có lỗi xảy ra');
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <div className="text-6xl mb-4">🛒</div>
        <h1 className="text-xl font-bold mb-2">Giỏ hàng trống trơn!</h1>
        <p className="text-muted mb-6">Thêm món từ thực đơn trước nha</p>
        <button
          onClick={() => router.push(`/cafe/${slug}${tableFromUrl ? `?table=${encodeURIComponent(tableFromUrl)}` : ''}`)}
          className="bg-accent text-white font-semibold px-6 py-3 rounded-xl active:scale-95 transition-transform"
        >
          Quay Lại Thực Đơn
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-dvh">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-surface border-b border-border px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
          aria-label="Quay lại"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-bold">Thanh Toán ⚽</h1>
      </div>

      <form onSubmit={(e) => e.preventDefault()} className="flex flex-col flex-1">
        <div className="flex-1 px-4 py-5 max-w-lg mx-auto w-full space-y-6">
          {/* Cart Items */}
          <section>
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
              Đơn của bạn
            </h2>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.menu_item_id}
                  className="bg-surface rounded-xl border border-border/50 p-3 flex items-center gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{item.name}</p>
                    <p className="text-accent font-bold text-sm mt-0.5">
                      {(item.price * item.quantity).toLocaleString()}đ
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        item.quantity === 1
                          ? removeItem(item.menu_item_id)
                          : updateQuantity(item.menu_item_id, item.quantity - 1)
                      }
                      className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center active:scale-95 transition-transform"
                    >
                      {item.quantity === 1 ? (
                        <Trash2 size={14} className="text-red-500" />
                      ) : (
                        <Minus size={14} />
                      )}
                    </button>
                    <span className="text-sm font-bold w-5 text-center">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => item.quantity < 10 && updateQuantity(item.menu_item_id, item.quantity + 1)}
                      disabled={item.quantity >= 10}
                      className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Customer Info Form */}
          <section>
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
              Thông tin của bạn
            </h2>
            <div className="space-y-3">
              <div>
                <label htmlFor="name" className="block text-sm font-medium mb-1">
                  Tên <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 30))}
                  placeholder="VD: Nguyễn Văn A"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-colors"
                />
              </div>
              <div>
                <label htmlFor="phone" className="block text-sm font-medium mb-1">
                  Số điện thoại <span className="text-red-500">*</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  maxLength={10}
                  placeholder="0912 345 678"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-colors"
                />
              </div>
              <div>
                <label htmlFor="table" className="block text-sm font-medium mb-1">
                  Số bàn <span className="text-red-500">*</span>
                </label>
                <input
                  id="table"
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value.slice(0, 10))}
                  maxLength={10}
                  placeholder="VD: 5"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-colors"
                />
              </div>
              <div>
                <label htmlFor="note" className="block text-sm font-medium mb-1">
                  Ghi chú <span className="text-muted text-xs">(tuỳ chọn)</span>
                </label>
                <textarea
                  id="note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Yêu cầu đặc biệt, Không cay, không rau..."
                  rows={2}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-surface text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-colors resize-none"
                />
              </div>
            </div>
          </section>

          {/*{!orderingOpen && (*/}
          {/*  <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 rounded-xl text-center font-medium">*/}
          {/*    Vui lòng đặt món ăn vào khung giờ từ 10 giờ tối - 6 giờ sáng. Cảm ơn quý khách.*/}
          {/*  </div>*/}
          {/*)}*/}

          {error && (
            <div className="bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
              {error}
            </div>
          )}
        </div>

        {/* Bottom Submit */}
        <div className="sticky bottom-0 bg-surface border-t border-border px-4 py-4">
          <div className="max-w-lg mx-auto">
            <div className="flex justify-between items-center mb-3">
              <span className="text-muted text-sm font-medium">Tổng cộng</span>
              <span className="text-xl font-bold text-accent">
                {totalPrice.toLocaleString()}đ
              </span>
            </div>
            <GeoCheckButton
              cafeLat={cafeLat}
              cafeLng={cafeLng}
              onBeforeGeoCheck={validateForm}
              onConfirmed={placeOrder}
              submitting={submitting}
              // disabled={items.length === 0 || !orderingOpen}
            />
          </div>
        </div>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-dvh">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
