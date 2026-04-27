'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import { Cafe, MenuItem } from '@/src/types';
import MenuItemCard from '@/src/components/MenuItemCard';
import CartBar from '@/src/components/CartBar';
import { MapPin, Loader2 } from 'lucide-react';

export default function CafeMenuPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [cafe, setCafe] = useState<Cafe | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);

      const { data: cafeData, error: cafeError } = await supabase
        .from('cafes')
        .select('*')
        .eq('slug', slug)
        .single();

      if (cafeError || !cafeData) {
        setError('Không tìm thấy quán');
        setLoading(false);
        return;
      }

      setCafe(cafeData);

      // Track QR scan — fire-and-forget, never blocks UI
      supabase.functions.invoke('track-qr-scan', {
        body: { cafeId: cafeData.id },
      }).catch(() => {});

      const { data: items, error: itemsError } = await supabase
        .from('menu_items')
        .select('*')
        .eq('status', 'ACTIVE');

      if (itemsError) {
        setError('Tải thực đơn thất bại');
        setLoading(false);
        return;
      }

      setMenuItems(items || []);
      setLoading(false);
    }

    fetchData();
  }, [slug]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center min-h-dvh">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  if (error || !cafe) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center min-h-dvh px-6 text-center">
        <div className="text-6xl mb-4">😕</div>
        <h1 className="text-xl font-bold mb-2">Ối!</h1>
        <p className="text-muted">{error || 'Đã có lỗi xảy ra'}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-dvh pb-24">
      {/* Header */}
      <div className="bg-gradient-to-br from-green-600 to-green-700 text-white px-5 pt-10 pb-6">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-1.5 text-green-100 text-xs font-medium mb-1">
            <span>⚽</span>
            <span>Quán đối tác FIFA WC 2026</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{cafe.name}</h1>
          {cafe.location && (
            <div className="flex items-center gap-1 mt-1.5 text-green-100 text-sm">
              <MapPin size={14} />
              <span>{cafe.location}</span>
            </div>
          )}
        </div>
      </div>

      {/* Menu */}
      <div className="flex-1 px-4 py-5 max-w-lg mx-auto w-full">
        <h2 className="text-lg font-bold mb-4">Thực Đơn 🔥</h2>

        {menuItems.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <p className="text-lg">Hiện chưa có món nào, quay lại sau nha!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {menuItems.map((item) => (
              <MenuItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>

      {/* Floating Cart Bar */}
      <CartBar />
    </div>
  );
}
