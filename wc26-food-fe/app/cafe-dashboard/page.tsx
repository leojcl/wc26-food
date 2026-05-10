'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import {
  RefreshCw,
  QrCode,
  ShoppingBag,
  DollarSign,
  Loader2,
  BarChart3,
  TrendingUp,
  Clock,
  LogOut,
} from 'lucide-react';

interface CafeInfo {
  id: string;
  name: string;
  slug: string;
  location: string;
}

interface RecentOrder {
  id: string;
  table_number: string;
  total_amount: number;
  created_at: string;
  customers: { name: string; phone: string } | null;
}

function CafeDashboardContent() {
  const router = useRouter();
  const [cafeId, setCafeId] = useState<string | null>(null);

  const [cafe, setCafe] = useState<CafeInfo | null>(null);
  const [qrScanCount, setQrScanCount] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      const refId = user?.app_metadata?.reference_id as string | undefined;
      setCafeId(refId ?? null);
      if (!refId) setLoading(false);
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const fetchDashboard = useCallback(
    async (isRefresh = false) => {
      if (!cafeId) return;

      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const sevenDaysAgo = new Date(
        Date.now() - 7 * 24 * 60 * 60 * 1000
      ).toISOString();

      try {
        // Fetch cafe info
        const { data: cafeData, error: cafeError } = await supabase
          .from('cafes')
          .select('id, name, slug, location')
          .eq('id', cafeId)
          .single();

        if (cafeError || !cafeData) {
          setError('Không tìm thấy quán');
          setLoading(false);
          setRefreshing(false);
          return;
        }
        setCafe(cafeData);

        // Fetch QR scan count (last 7 days)
        const { count: scanCount } = await supabase
          .from('qr_scan')
          .select('*', { count: 'exact', head: true })
          .eq('cafe_id', cafeId)
          .gte('created_at', sevenDaysAgo);

        setQrScanCount(scanCount || 0);

        // Fetch confirmed orders (last 7 days)
        const { data: confirmedOrders } = await supabase
          .from('orders')
          .select('id, total_amount')
          .eq('cafe_id', cafeId)
          .eq('status', 'CONFIRMED')
          .gte('created_at', sevenDaysAgo);

        const orders = confirmedOrders || [];
        setOrderCount(orders.length);
        setTotalRevenue(orders.reduce((sum, o) => sum + o.total_amount, 0));

        // Fetch 5 most recent confirmed orders
        const { data: recent } = await supabase
          .from('orders')
          .select('id, table_number, total_amount, created_at, customers ( name, phone )')
          .eq('cafe_id', cafeId)
          .eq('status', 'CONFIRMED')
          .order('created_at', { ascending: false })
          .limit(5);

        setRecentOrders((recent as unknown as RecentOrder[]) || []);
      } catch {
        setError('Tải dữ liệu thất bại');
      }

      setLoading(false);
      setRefreshing(false);
    },
    [cafeId]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!cafeId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <BarChart3 size={48} className="text-muted mb-4 opacity-40" />
        <h1 className="text-xl font-bold mb-2">Không có quyền truy cập</h1>
        <p className="text-muted text-sm">Tài khoản chưa được liên kết với quán nào.</p>
      </div>
    );
  }

  const conversionRate =
    qrScanCount > 0 ? ((orderCount / qrScanCount) * 100).toFixed(1) : '0';

  return (
    <div className="min-h-dvh bg-background">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-surface border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 size={22} className="text-accent" />
            <div>
              <h1 className="text-lg font-bold leading-tight">
                {cafe?.name || 'Dashboard'}
              </h1>
              <p className="text-xs text-muted">7 ngày gần nhất</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover active:scale-95 transition-all disabled:opacity-60"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
              Làm mới
            </button>
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl hover:bg-gray-100 transition-colors text-muted"
              title="Đăng xuất"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-5 space-y-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Metrics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* QR Scans */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                <QrCode size={16} className="text-blue-600" />
              </div>
              <span className="text-xs font-medium text-muted">Lượt quét QR</span>
            </div>
            <p className="text-2xl font-bold">{qrScanCount.toLocaleString()}</p>
          </div>

          {/* Orders */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                <ShoppingBag size={16} className="text-green-600" />
              </div>
              <span className="text-xs font-medium text-muted">Đơn hàng</span>
            </div>
            <p className="text-2xl font-bold">{orderCount.toLocaleString()}</p>
          </div>

          {/* Revenue */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                <DollarSign size={16} className="text-emerald-600" />
              </div>
              <span className="text-xs font-medium text-muted">Doanh thu</span>
            </div>
            <p className="text-2xl font-bold text-accent">
              {totalRevenue.toLocaleString()}đ
            </p>
          </div>

          {/* Conversion */}
          <div className="bg-surface rounded-xl border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                <TrendingUp size={16} className="text-purple-600" />
              </div>
              <span className="text-xs font-medium text-muted">Tỉ lệ đặt</span>
            </div>
            <p className="text-2xl font-bold">{conversionRate}%</p>
          </div>
        </div>

        {/* Recent Confirmed Orders */}
        <div>
          <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
            Đơn hàng gần đây
          </h2>

          {recentOrders.length === 0 ? (
            <div className="bg-surface rounded-xl border border-border p-8 text-center text-muted">
              <ShoppingBag size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">Chưa có đơn hàng được xác nhận</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-surface rounded-xl border border-border/50 px-4 py-3 flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm truncate">
                        {order.customers?.name || 'Khách'}
                      </span>
                      <span className="text-xs text-muted">
                        Bàn {order.table_number}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5 text-xs text-muted">
                      <Clock size={10} />
                      {new Date(order.created_at).toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <span className="font-bold text-accent text-sm shrink-0 ml-3">
                    {order.total_amount.toLocaleString()}đ
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CafeDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-dvh">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      }
    >
      <CafeDashboardContent />
    </Suspense>
  );
}
