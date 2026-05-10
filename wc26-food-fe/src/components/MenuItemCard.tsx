'use client';

import Image from 'next/image';
import { Plus, Minus } from 'lucide-react';
import { useCartStore } from '@/src/store/cartStore';
import { MenuItem } from '@/src/types';

const MAX_QTY = 10;

interface MenuItemCardProps {
  item: MenuItem;
  vendorClosed?: boolean;
  orderingClosed?: boolean;
}

export default function MenuItemCard({ item, vendorClosed = false, orderingClosed = false }: MenuItemCardProps) {
  const { items, addItem, updateQuantity } = useCartStore();
  const cartItem = items.find((i) => i.menu_item_id === item.id);
  const quantity = cartItem?.quantity || 0;

  const actionsDisabled = vendorClosed || orderingClosed;
  const atMax = quantity >= MAX_QTY;

  const handleAdd = () => {
    if (actionsDisabled || atMax) return;
    addItem({
      menu_item_id: item.id,
      name: item.name,
      price: item.price,
      image_url: item.image_url,
    });
  };

  const handleDecrease = () => {
    if (quantity > 0) {
      updateQuantity(item.id, quantity - 1);
    }
  };

  return (
    <div className="bg-surface rounded-2xl overflow-hidden shadow-sm border border-border/50 transition-shadow hover:shadow-md">
      <div className={`relative w-full aspect-[4/3] bg-gray-100 ${vendorClosed ? 'grayscale opacity-60' : ''}`}>
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 50vw, 33vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted text-sm">
            Chưa có ảnh
          </div>
        )}
        {vendorClosed && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="bg-gray-900/80 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              Hết món / Đóng bếp
            </span>
          </div>
        )}
      </div>

      <div className="p-3">
        <h3 className="font-semibold text-sm leading-tight line-clamp-2 text-foreground">
          {item.name}
        </h3>
        <div className="flex items-center justify-between mt-2">
          <span className="text-accent font-bold text-base">
            {item.price.toLocaleString()}đ
          </span>

          {quantity === 0 ? (
            <button
              onClick={handleAdd}
              disabled={actionsDisabled}
              className="flex items-center justify-center w-9 h-9 rounded-full bg-accent text-white active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
              aria-label={`Thêm ${item.name} vào giỏ`}
            >
              <Plus size={18} strokeWidth={2.5} />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleDecrease}
                className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 text-foreground active:scale-95 transition-transform"
                aria-label="Giảm số lượng"
              >
                <Minus size={16} strokeWidth={2.5} />
              </button>
              <span className="text-sm font-bold w-5 text-center">{quantity}</span>
              <button
                onClick={handleAdd}
                disabled={actionsDisabled || atMax}
                className="flex items-center justify-center w-8 h-8 rounded-full bg-accent text-white active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
                aria-label="Tăng số lượng"
              >
                <Plus size={16} strokeWidth={2.5} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
