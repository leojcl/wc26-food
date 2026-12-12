'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import { Cafe, MenuItem } from '@/src/types';
import MenuItemCard from '@/src/components/MenuItemCard';
import CartBar from '@/src/components/CartBar';
import { isOrderingOpen } from '@/src/lib/isOrderingOpen';
import { MapPin, Loader2, RefreshCw, Trophy } from 'lucide-react';
import Link from 'next/link';

type MenuItemWithVendor = MenuItem & {
  vendor_id: string | null;
  vendors: { is_open: boolean } | { is_open: boolean }[] | null;
};

const isVendorOpen = (item: MenuItemWithVendor) => {
  if (item.vendor_id === null) return true;
  if (item.vendors === null) return false;
  if (Array.isArray(item.vendors)) return item.vendors.some((vendor) => vendor.is_open === true);
  return item.vendors.is_open === true;
};

function CafeMenuContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const table = searchParams.get('table') || '';

  const [cafe, setCafe] = useState<Cafe | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemWithVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshingMenu, setRefreshingMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderingOpen] = useState<boolean>(() => isOrderingOpen());

  const fetchMenuItems = useCallback(async () => {
    const { data: items, error: itemsError } = await supabase
      .from('menu_items')
      .select('*, vendors:vendor_id(is_open)')
      .eq('status', 'ACTIVE');

    if (itemsError) {
      throw new Error('Tải thực đơn thất bại');
    }

    const availableItems = ((items as MenuItemWithVendor[]) || []).filter(isVendorOpen);

    setMenuItems(availableItems);
  }, []);

  const refreshMenuItems = async () => {
    setRefreshingMenu(true);
    setError(null);

    try {
      await fetchMenuItems();
    } catch {
      setError('Tải thực đơn thất bại');
    } finally {
      setRefreshingMenu(false);
    }
  };

  useEffect(() => {
    if (!slug) {
      setError('Link QR không hợp lệ');
      setLoading(false);
      return;
    }

    async function fetchData() {
      setLoading(true);
      setError(null);

      try {
        const { data: cafeData, error: cafeError } = await supabase
          .from('cafes')
          .select('id, name, slug, location, lat, lng, created_at')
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

        await fetchMenuItems();
      } catch {
        setError('Không thể kết nối. Vui lòng thử lại.');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [fetchMenuItems, slug]);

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

  const supportPhone = process.env.NEXT_PUBLIC_SUPPORT_PHONE;
  const MARQUEE_ITEM = `⚽ Cần hỗ trợ, vui lòng gọi: ${supportPhone} 🏆`;
  const MARQUEE_REPEAT = 8;

  return (
    <div className="flex flex-col min-h-dvh pb-24">
      {/* Support Marquee Banner */}
      {supportPhone && (
      <div className="overflow-hidden bg-yellow-400 border-b-2 border-yellow-500 py-1.5 select-none">
        <div className="flex whitespace-nowrap animate-marquee">
          {Array.from({ length: MARQUEE_REPEAT }).map((_, i) => (
            <span
              key={i}
              className="inline-block flex-shrink-0 text-black font-bold text-xs tracking-wide px-10"
            >
              {MARQUEE_ITEM}
            </span>
          ))}
        </div>
      </div>
      )}

      {/* Header */}
      <div className="bg-gradient-to-br from-green-600 to-green-700 text-white px-5 pt-10 pb-6">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-1.5 text-green-100 text-xs font-medium mb-1">
            <span>⚽</span>
            <span>Quán đối tác mùa World Cup 2026</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{cafe.name}</h1>
              {cafe.location && (
                <div className="flex items-center gap-1 mt-1.5 text-green-100 text-sm">
                  <MapPin size={14} />
                  <span>{cafe.location}</span>
                </div>
              )}
            </div>
            <div className="shrink-0 flex flex-col gap-2">
              <button
                type="button"
                onClick={refreshMenuItems}
                disabled={refreshingMenu}
                className="flex items-center justify-center gap-1.5 bg-white/15 backdrop-blur-sm text-white text-xs font-semibold px-3 py-2 rounded-xl border border-white/20 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100"
              >
                <RefreshCw size={14} className={refreshingMenu ? 'animate-spin' : ''} />
                Làm mới món
              </button>
              <Link
                href={`/matches?cafe=${encodeURIComponent(slug)}${table ? `&table=${encodeURIComponent(table)}` : ''}`}
                className="flex items-center justify-center gap-1.5 bg-white/15 backdrop-blur-sm text-white text-xs font-semibold px-3 py-2 rounded-xl border border-white/20 active:scale-95 transition-all"
              >
                <Trophy size={14} />
                Lịch Thi Đấu
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Menu */}
      <div className="flex-1 px-4 py-5 max-w-lg mx-auto w-full">
        <h2 className="text-lg font-bold mb-4">Thực Đơn 🔥</h2>

        {!orderingOpen && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3 rounded-xl mb-4 text-center font-medium">
            Vui lòng đặt món ăn vào khung giờ từ 10 giờ tối - 6 giờ sáng. Cảm ơn quý khách.
          </div>
        )}

        {menuItems.length === 0 ? (
          <div className="text-center py-12 text-muted">
            <p className="text-lg">Hiện chưa có món nào, quay lại sau nha!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {menuItems.map((item) => (
              <MenuItemCard
                key={item.id}
                item={item}
                vendorClosed={!isVendorOpen(item)}
                orderingClosed={!orderingOpen}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating Cart Bar */}
      <CartBar table={table} />
    </div>
  );
}

export default function CafeMenuPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center min-h-dvh">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      }
    >
      <CafeMenuContent />
    </Suspense>
  );
}
