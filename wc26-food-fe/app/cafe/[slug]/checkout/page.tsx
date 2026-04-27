'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import { useCartStore } from '@/src/store/cartStore';
import { ArrowLeft, Minus, Plus, Trash2, Loader2 } from 'lucide-react';

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  const { items, updateQuantity, removeItem, getTotalPrice, clearCart } = useCartStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalPrice = getTotalPrice();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (!name.trim() || !phone.trim() || !tableNumber.trim()) {
      setError('Vui lòng điền đầy đủ thông tin bắt buộc nha!');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // 1. Get cafe by slug
      const { data: cafe, error: cafeError } = await supabase
        .from('cafes')
        .select('id')
        .eq('slug', slug)
        .single();

      if (cafeError || !cafe) throw new Error('Không tìm thấy quán');

      // 2. UPSERT customer by phone
      const { data: existingCustomer } = await supabase
        .from('customers')
        .select('id')
        .eq('phone', phone.trim())
        .single();

      let customerId: string;

      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const { data: newCustomer, error: customerError } = await supabase
          .from('customers')
          .insert({ name: name.trim(), phone: phone.trim() })
          .select('id')
          .single();

        if (customerError || !newCustomer) throw new Error('Tạo khách hàng thất bại');
        customerId = newCustomer.id;
      }

      // 3. Insert order
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          cafe_id: cafe.id,
          customer_id: customerId,
          table_number: tableNumber.trim(),
          total_amount: totalPrice,
          status: 'PENDING',
          note: note.trim() || null,
        })
        .select('id')
        .single();

      if (orderError || !order) throw new Error('Tạo đơn hàng thất bại');

      // 4. Insert order items
      const orderItems = items.map((item) => ({
        order_id: order.id,
        menu_item_id: item.menu_item_id,
        quantity: item.quantity,
        price: item.price,
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) throw new Error('Lưu món thất bại');

      // 5. Success — clear cart and redirect
      clearCart();
      router.push(`/cafe/${slug}/success?order=${order.id}`);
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
          onClick={() => router.push(`/cafe/${slug}`)}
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

      <form onSubmit={handleSubmit} className="flex flex-col flex-1">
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
                      onClick={() => updateQuantity(item.menu_item_id, item.quantity + 1)}
                      className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center active:scale-95 transition-transform"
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
                  onChange={(e) => setName(e.target.value)}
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
                  onChange={(e) => setPhone(e.target.value)}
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
                  onChange={(e) => setTableNumber(e.target.value)}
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
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white font-bold text-base py-4 rounded-2xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Đang đặt món...
                </>
              ) : (
                'Đặt Món Ngay 🚀'
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
