'use client';

import { useState, useCallback, useRef, useEffect, Suspense } from 'react';
import { RefreshCw, Trophy, Loader2, UtensilsCrossed, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import TabSwitcher from '@/src/components/matches/TabSwitcher';
import MatchCard from '@/src/components/matches/MatchCard';
import { seedMatches, type Match } from '@/src/data/matches';
import { useCartStore } from '@/src/store/cartStore';

const TABS = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'upcoming', label: 'Sắp tới' },
  { id: 'results', label: 'Kết quả' },
];

const REFRESH_COOLDOWN = 5 * 60; // 5 minutes in seconds

function isToday(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function groupByDate(matches: Match[]) {
  const groups: Record<string, Match[]> = {};
  for (const m of matches) {
    const key = new Date(m.matchDate).toLocaleDateString('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    if (!groups[key]) groups[key] = [];
    groups[key].push(m);
  }
  return groups;
}

function formatCooldown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function MatchesContent() {
  const searchParams = useSearchParams();
  const cafeSlug = searchParams.get('cafe') || '';
  const table = searchParams.get('table') || '';
  const menuUrl = cafeSlug
    ? `/cafe/${cafeSlug}${table ? `?table=${encodeURIComponent(table)}` : ''}`
    : '/';

  const [matches, setMatches] = useState<Match[]>(seedMatches);
  const [activeTab, setActiveTab] = useState('today');
  const [refreshing, setRefreshing] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { items, getTotalItems, getTotalPrice } = useCartStore();
  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  const handleRefresh = useCallback(() => {
    if (cooldown > 0) return;

    setRefreshing(true);
    // Simulate fetch — replace with real API call later
    setTimeout(() => {
      setMatches([...seedMatches]);
      setRefreshing(false);

      // Start cooldown
      setCooldown(REFRESH_COOLDOWN);
      cooldownRef.current = setInterval(() => {
        setCooldown((prev) => {
          if (prev <= 1) {
            if (cooldownRef.current) clearInterval(cooldownRef.current);
            cooldownRef.current = null;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }, 600);
  }, [cooldown]);

  // Filter matches by tab
  const filtered = matches.filter((m) => {
    if (activeTab === 'today') return isToday(m.matchDate) || m.status === 'LIVE';
    if (activeTab === 'upcoming') return m.status === 'UPCOMING';
    if (activeTab === 'results') return m.status === 'FINISHED';
    return true;
  });

  const dateGroups = groupByDate(filtered);

  return (
    <div className="min-h-dvh bg-[#0a0e1a] text-white">
      {/* Header */}
      <div className="sticky top-0 z-40 backdrop-blur-xl bg-[#0a0e1a]/90 border-b border-white/5">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <Trophy size={18} className="text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight">
                World Cup 2026
              </h1>
              <p className="text-[11px] text-gray-500 font-medium">
                🇺🇸 🇲🇽 🇨🇦 FIFA WC 26
              </p>
            </div>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing || cooldown > 0}
            className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 active:scale-95 transition-all disabled:opacity-50 disabled:active:scale-100"
            aria-label="Refresh"
          >
            {refreshing ? (
              <Loader2 size={14} className="animate-spin text-teal-400" />
            ) : (
              <RefreshCw size={14} className="text-gray-400" />
            )}
            {cooldown > 0 && (
              <span className="text-[11px] font-mono text-gray-500 tabular-nums">
                {formatCooldown(cooldown)}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-5">
        {/* Tabs */}
        <TabSwitcher tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

        {/* Match List */}
        {Object.keys(dateGroups).length === 0 ? (
          <div className="text-center py-16">
            <Trophy size={40} className="mx-auto mb-3 text-gray-700" />
            <p className="text-gray-500 font-medium">
              {activeTab === 'results'
                ? 'Chưa có kết quả nào'
                : activeTab === 'today'
                  ? 'Không có trận đấu hôm nay'
                  : 'Không có trận đấu sắp tới'}
            </p>
          </div>
        ) : (
          Object.entries(dateGroups).map(([date, groupMatches]) => (
            <div key={date}>
              {/* Date Header */}
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {date}
                </span>
                <div className="flex-1 h-px bg-white/5" />
              </div>

              {/* Cards */}
              <div className="space-y-3">
                {groupMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </div>
          ))
        )}

        {/* CTA: Order food */}
        <div className={`pt-4 ${items.length > 0 ? 'pb-28' : 'pb-8'}`}>
          <div className="rounded-2xl bg-gradient-to-r from-teal-600/20 via-emerald-600/20 to-green-600/20 border border-teal-500/20 p-5 text-center">
            <div className="text-2xl mb-2">🍻⚽</div>
            <h3 className="font-bold text-base mb-1">
              Đói bụng rồi?
            </h3>
            <p className="text-sm text-gray-400 mb-4">
              Gọi đồ ăn ngay, thưởng thức trận đấu trọn vẹn!
            </p>
            <Link
              href={menuUrl}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-teal-500 to-emerald-500 text-white font-semibold px-6 py-3 rounded-xl active:scale-95 transition-transform shadow-lg shadow-teal-500/20 hover:shadow-teal-500/30"
            >
              <UtensilsCrossed size={16} />
              Đặt Món Ngay
            </Link>
          </div>
        </div>
      </div>

      {/* Sticky Mini-Cart Bar */}
      {items.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 pt-2">
          <Link
            href={menuUrl}
            className="w-full max-w-lg mx-auto flex items-center justify-between bg-gradient-to-r from-teal-500 to-emerald-500 text-white rounded-2xl px-5 py-4 shadow-lg shadow-teal-500/25 active:scale-[0.98] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <ShoppingBag size={20} />
                <span className="absolute -top-2 -right-2 bg-white text-teal-600 text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                  {totalItems}
                </span>
              </div>
              <span className="font-semibold text-sm">Giỏ hàng của bạn</span>
            </div>
            <span className="font-bold text-base">
              {totalPrice.toLocaleString()}đ
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function MatchesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-dvh bg-[#0a0e1a]">
          <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
        </div>
      }
    >
      <MatchesContent />
    </Suspense>
  );
}
