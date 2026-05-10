'use client';

import { ShoppingBag } from 'lucide-react';
import { useCartStore } from '@/src/store/cartStore';
import { useRouter, useParams } from 'next/navigation';

interface CartBarProps {
  table?: string;
}

export default function CartBar({ table }: CartBarProps) {
  const { items, getTotalItems, getTotalPrice } = useCartStore();
  const router = useRouter();
  const params = useParams();
  const slug = params.slug as string;

  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();

  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 pt-2">
      <button
        onClick={() => router.push(`/cafe/${slug}/checkout${table ? `?table=${encodeURIComponent(table)}` : ''}`)}
        className="w-full max-w-lg mx-auto flex items-center justify-between bg-accent hover:bg-accent-hover text-white rounded-2xl px-5 py-4 shadow-lg shadow-accent/25 active:scale-[0.98] transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <ShoppingBag size={22} />
            <span className="absolute -top-2 -right-2 bg-white text-accent text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
              {totalItems}
            </span>
          </div>
          <span className="font-semibold text-base">Xem Giỏ Hàng</span>
        </div>
        <span className="font-bold text-lg">
          {totalPrice.toLocaleString()}đ
        </span>
      </button>
    </div>
  );
}
