'use client';

import { useEffect, useState, useCallback, useTransition, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/src/lib/supabaseClient';
import {
  RefreshCw,
  Phone,
  CheckCircle,
  Clock,
  DollarSign,
  Loader2,
  ShieldCheck,
  Package,
  QrCode,
  ChevronDown,
  LogOut,
  X,
  Bell,
  BellOff,
  UtensilsCrossed,
  UserCog,
} from 'lucide-react';
import { toggleVendorIsOpen } from './actions';
import MenuItemForm from '@/src/components/admin/MenuItemForm';
import UserRoleModal from '@/src/components/admin/UserRoleModal';

const PAGE_SIZE = 20;

interface OrderWithDetails {
  id: string;
  cafe_id: string;
  customer_id: string;
  table_number: string;
  total_amount: number;
  status: string;
  note: string | null;
  created_at: string;
  customers: { name: string; phone: string } | null;
  cafes: { name: string } | null;
  order_items: { quantity: number; price: number; menu_items: { name: string; vendors: { name: string } | null } | null }[];
}

interface Stats {
  revenue: number;
  pending: number;
  confirmed: number;
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'CONFIRMED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
        <CheckCircle size={12} />
        Đã xác nhận
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-700">
      <Clock size={12} />
      Chờ xác nhận
    </span>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [stats, setStats] = useState<Stats>({ revenue: 0, pending: 0, confirmed: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [vendorName, setVendorName] = useState<string>('');
  const [vendorIsOpen, setVendorIsOpen] = useState<boolean>(true);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [toggleSuccess, setToggleSuccess] = useState<string | null>(null);
  const [isTogglePending, startToggleTransition] = useTransition();
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [vendorList, setVendorList] = useState<{ id: string; name: string }[]>([]);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [newOrderIds, setNewOrderIds] = useState(new Set<string>());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const rawAudioRef = useRef<ArrayBuffer | null>(null);
  const soundEnabledRef = useRef(false);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const fetchStats = useCallback(async (role: string | null, vid: string | null) => {
    if (role === 'food_vendor' && vid) {
      const { data } = await supabase
        .from('order_items')
        .select('price, quantity, order_id, menu_items!inner ( vendor_id ), orders!inner ( status )')
        .filter('menu_items.vendor_id', 'eq', vid);
      if (data) {
        type VendorItem = { price: number; quantity: number; order_id: string; orders: { status: string } };
        const items = data as unknown as VendorItem[];
        const pendingIds = new Set(items.filter((i) => i.orders.status === 'PENDING').map((i) => i.order_id));
        const confirmedIds = new Set(items.filter((i) => i.orders.status === 'CONFIRMED').map((i) => i.order_id));
        setStats({
          revenue: items.filter((i) => i.orders.status === 'CONFIRMED').reduce((s, i) => s + i.price * i.quantity, 0),
          pending: pendingIds.size,
          confirmed: confirmedIds.size,
        });
      }
    } else {
      const { data } = await supabase.from('orders').select('status, total_amount');
      if (data) {
        setStats({
          revenue: data.filter((o) => o.status === 'CONFIRMED').reduce((s, o) => s + o.total_amount, 0),
          pending: data.filter((o) => o.status === 'PENDING').length,
          confirmed: data.filter((o) => o.status === 'CONFIRMED').length,
        });
      }
    }
  }, []);

  const fetchPage = useCallback(async (afterCursor: string | null, role: string | null, vid: string | null) => {
    if (role === 'food_vendor' && vid) {
      let q = supabase
        .from('orders')
        .select(`
          *,
          customers ( name, phone ),
          cafes ( name ),
          order_items!inner ( quantity, price, menu_items!inner ( name, vendor_id, vendors ( name ) ) )
        `)
        .filter('order_items.menu_items.vendor_id', 'eq', vid)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);
      if (afterCursor) q = q.lt('created_at', afterCursor);
      return q;
    }

    let q = supabase
      .from('orders')
      .select(`
        *,
        customers ( name, phone ),
        cafes ( name ),
        order_items ( quantity, price, menu_items ( name, vendors ( name ) ) )
      `)
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE);
    if (afterCursor) q = q.lt('created_at', afterCursor);
    return q;
  }, []);

  const fetchOrders = useCallback(async (isRefresh = false, role: string | null = null, vid: string | null = null) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [pageResult] = await Promise.all([fetchPage(null, role, vid), fetchStats(role, vid)]);
      const { data, error: fetchError } = pageResult;

      if (fetchError) {
        setError('Tải đơn hàng thất bại');
      } else {
        const rows = (data as OrderWithDetails[]) || [];
        setOrders(rows);
        setHasMore(rows.length === PAGE_SIZE);
        setCursor(rows.length > 0 ? rows[rows.length - 1].created_at : null);
      }
    } catch {
      setError('Không thể kết nối. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchPage, fetchStats]);

  const playNotificationSound = useCallback(async () => {
    if (!soundEnabledRef.current) return;
    const ctx = audioCtxRef.current;
    const buffer = audioBufferRef.current;
    if (!ctx || ctx.state === 'closed' || !buffer) return;
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      try { currentSourceRef.current?.stop(); } catch { /* already ended */ }
      const source = ctx.createBufferSource();
      currentSourceRef.current = source;
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = () => { currentSourceRef.current = null; };
      source.start(0);
    } catch { /* silent */ }
  }, []);

  const handleToggleSound = useCallback(async () => {
    if (soundEnabledRef.current) {
      soundEnabledRef.current = false;
      setSoundEnabled(false);
      try { currentSourceRef.current?.stop(); } catch { /* already ended */ }
      currentSourceRef.current = null;
      audioCtxRef.current?.suspend().catch(() => {});
      return;
    }
    soundEnabledRef.current = true;
    setSoundEnabled(true);
    try {
      let ctx = audioCtxRef.current;
      if (!ctx || ctx.state === 'closed') {
        ctx = new AudioContext();
        audioCtxRef.current = ctx;
        audioBufferRef.current = null;
      }
      if (ctx.state === 'suspended') await ctx.resume();
      if (!audioBufferRef.current && rawAudioRef.current) {
        audioBufferRef.current = await ctx.decodeAudioData(rawAudioRef.current.slice(0));
      }
      if (audioBufferRef.current && soundEnabledRef.current) {
        try { currentSourceRef.current?.stop(); } catch { /* already ended */ }
        const source = ctx.createBufferSource();
        currentSourceRef.current = source;
        source.buffer = audioBufferRef.current;
        source.connect(ctx.destination);
        source.onended = () => { currentSourceRef.current = null; };
        source.start(0, 0, 4);
      }
    } catch {
      soundEnabledRef.current = false;
      setSoundEnabled(false);
    }
  }, []);

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);

    try {
      const { data, error: fetchError } = await fetchPage(cursor, userRole, vendorId);
      if (!fetchError && data) {
        const rows = data as OrderWithDetails[];
        setOrders((prev) => [...prev, ...rows]);
        setHasMore(rows.length === PAGE_SIZE);
        setCursor(rows.length > 0 ? rows[rows.length - 1].created_at : null);
      }
    } catch {
      // silent — loadMore failure is non-critical
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      const role = user?.app_metadata?.role ?? null;
      const ref = user?.app_metadata?.reference_id as string | undefined;
      setUserRole(role);
      let vid: string | null = null;
      if (role === 'food_vendor' && ref) {
        vid = ref;
        setVendorId(ref);
        const { data: vendorData } = await supabase
          .from('vendors')
          .select('name, is_open')
          .eq('id', ref)
          .single();
        if (vendorData) {
          setVendorName(vendorData.name);
          setVendorIsOpen(vendorData.is_open);
        }
      }
      await fetchOrders(false, role, vid);
    }
    init();
  }, [fetchOrders]);

  useEffect(() => {
    fetch('/audio/Am_thanh_don_hang_den.mp3')
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        rawAudioRef.current = buf;
      })
      .catch(() => {});
    return () => {
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!userRole) return;

    const channel = supabase
      .channel('orders-new-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        async (payload) => {
          const inserted = payload.new as { id: string };

          const getOrderDetails = async (): Promise<OrderWithDetails | null> => {
            if (userRole === 'food_vendor' && vendorId) {
              const { data } = await supabase
                .from('orders')
                .select(`
                  *,
                  customers ( name, phone ),
                  cafes ( name ),
                  order_items!inner ( quantity, price, menu_items!inner ( name, vendor_id, vendors ( name ) ) )
                `)
                .eq('id', inserted.id)
                .filter('order_items.menu_items.vendor_id', 'eq', vendorId)
                .maybeSingle();
              return data as OrderWithDetails | null;
            }
            const { data } = await supabase
              .from('orders')
              .select(`
                *,
                customers ( name, phone ),
                cafes ( name ),
                order_items ( quantity, price, menu_items ( name, vendors ( name ) ) )
              `)
              .eq('id', inserted.id)
              .maybeSingle();
            return data as OrderWithDetails | null;
          };

          const newOrder = await getOrderDetails();
          if (!newOrder) return;

          setOrders((prev) => [newOrder, ...prev]);
          setStats((prev) => ({ ...prev, pending: prev.pending + 1 }));
          setNewOrderIds((prev) => new Set([...prev, newOrder.id]));
          setTimeout(() => {
            setNewOrderIds((prev) => {
              const next = new Set(prev);
              next.delete(newOrder.id);
              return next;
            });
          }, 8000);
          await playNotificationSound();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userRole, vendorId, playNotificationSound]);

  useEffect(() => {
    if (!toggleError) return;
    const t = setTimeout(() => setToggleError(null), 4000);
    return () => clearTimeout(t);
  }, [toggleError]);

  useEffect(() => {
    if (!toggleSuccess) return;
    const t = setTimeout(() => setToggleSuccess(null), 3000);
    return () => clearTimeout(t);
  }, [toggleSuccess]);

  const handleToggleVendor = () => {
    if (!vendorId || isTogglePending) return;
    const newState = !vendorIsOpen;
    setVendorIsOpen(newState);
    setToggleSuccess(newState ? '🟢 Bếp đã mở!' : '🔴 Bếp đã đóng!');
    if (!soundEnabledRef.current) void handleToggleSound();
    startToggleTransition(async () => {
      const result = await toggleVendorIsOpen(vendorId, newState);
      if (!result.success) {
        setVendorIsOpen(!newState);
        setToggleSuccess(null);
        setToggleError(result.error ?? 'Cập nhật trạng thái thất bại.');
      }
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const handleConfirm = async (orderId: string) => {
    setConfirmingId(orderId);

    const { data, error: fnError } = await supabase.functions.invoke('confirm-order', {
      body: { orderId },
    });

    if (!fnError && data?.success) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'CONFIRMED' } : o))
      );
      setStats((prev) => {
        const order = orders.find((o) => o.id === orderId);
        const addedRevenue = userRole === 'food_vendor'
            ? (order?.order_items.reduce((s, oi) => s + oi.price * oi.quantity, 0) ?? 0)
            : (order?.total_amount ?? 0);
        return {
          revenue: prev.revenue + addedRevenue,
          pending: prev.pending - 1,
          confirmed: prev.confirmed + 1,
        };
      });
      // setStats((prev) => ({
      //   revenue: prev.revenue + (orders.find((o) => o.id === orderId)?.total_amount ?? 0),
      //   pending: prev.pending - 1,
      //   confirmed: prev.confirmed + 1,
      // }));
    }

    setConfirmingId(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 bg-surface border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck size={22} className="text-accent" />
            <div>
              <h1 className="text-lg font-bold leading-tight">Quản Lý Đơn Hàng</h1>
              {userRole && (
                <p className="text-xs text-muted">
                  {userRole === 'admin' ? 'Super Admin' : 'Nhà bếp'}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {userRole === 'admin' && (
              <>
                <button
                  onClick={() => setRoleModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-accent text-accent text-sm font-semibold hover:bg-accent/5 active:scale-95 transition-all"
                >
                  <UserCog size={16} />
                  Phân quyền
                </button>
                <button
                  onClick={async () => {
                    const { data } = await supabase.from('vendors').select('id, name').order('name');
                    setVendorList(data ?? []);
                    setMenuModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-accent text-accent text-sm font-semibold hover:bg-accent/5 active:scale-95 transition-all"
                >
                  <UtensilsCrossed size={16} />
                  Thêm Món
                </button>
                <button
                  onClick={() => router.push('/admin/qr')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-accent text-accent text-sm font-semibold hover:bg-accent/5 active:scale-95 transition-all"
                >
                  <QrCode size={16} />
                  Tạo QR Cafe
                </button>
              </>
            )}
            <button
              onClick={() => fetchOrders(true, userRole, vendorId)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover active:scale-95 transition-all disabled:opacity-60"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
              Làm mới
            </button>
            <button
              onClick={handleToggleSound}
              className={`p-2 rounded-xl transition-colors ${
                soundEnabled
                  ? 'bg-accent/10 text-accent'
                  : 'hover:bg-gray-100 text-muted'
              }`}
              title={soundEnabled ? 'Tắt âm thông báo' : 'Bật âm thông báo (nhấn để kích hoạt)'}
            >
              {soundEnabled ? <Bell size={18} /> : <BellOff size={18} />}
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

      <UserRoleModal open={roleModalOpen} onClose={() => setRoleModalOpen(false)} />

      {/* ── Add Menu Item Modal ── */}
      {menuModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-6">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMenuModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md max-h-[90dvh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setMenuModalOpen(false)}
              className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-surface hover:bg-gray-100 transition-colors"
              aria-label="Đóng"
            >
              <X size={18} className="text-muted" />
            </button>
            <MenuItemForm vendors={vendorList} />
          </div>
        </div>
      )}

      {toggleError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-red-600 text-white text-sm font-medium shadow-lg max-w-sm w-[calc(100%-2rem)] animate-in fade-in slide-in-from-top-2">
          <span className="flex-1">{toggleError}</span>
          <button onClick={() => setToggleError(null)} className="shrink-0 hover:opacity-75 transition-opacity">
            <X size={16} />
          </button>
        </div>
      )}
      {toggleSuccess && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-green-600 text-white text-sm font-medium shadow-lg max-w-sm w-[calc(100%-2rem)] animate-in fade-in slide-in-from-top-2">
            <span className="flex-1">{toggleSuccess}</span>
          </div>
      )}

      <div className="max-w-5xl mx-auto px-4 py-5 space-y-5">
        {/* Vendor Open/Close Toggle — food_vendor only */}
        {userRole === 'food_vendor' && vendorId && (
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm">{vendorName || 'Bếp của bạn'}</p>
              <p className={`text-xs font-medium mt-0.5 ${vendorIsOpen ? 'text-green-600' : 'text-red-500'}`}>
                {vendorIsOpen ? '🟢 Đang mở bếp' : '🔴 Đóng bếp'}
              </p>
            </div>
            <button
              onClick={handleToggleVendor}
              disabled={isTogglePending}
              aria-label={vendorIsOpen ? 'Đóng bếp' : 'Mở bếp'}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-60 ${
                vendorIsOpen ? 'bg-green-500' : 'bg-gray-300'
              }`}
            >
              {isTogglePending ? (
                <Loader2 className="absolute inset-0 m-auto h-4 w-4 animate-spin text-white" />
              ) : (
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                    vendorIsOpen ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              )}
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <DollarSign size={20} className="text-green-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Doanh thu (Đã xác nhận)</p>
              <p className="text-lg font-bold text-green-600">
                {stats.revenue.toLocaleString()}đ
              </p>
            </div>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center shrink-0">
              <Clock size={20} className="text-yellow-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Đang chờ</p>
              <p className="text-lg font-bold text-yellow-600">{stats.pending}</p>
            </div>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <Package size={20} className="text-green-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Đã xác nhận</p>
              <p className="text-lg font-bold text-green-600">{stats.confirmed}</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Orders List */}
        {orders.length === 0 ? (
          <div className="text-center py-16 text-muted">
            <Package size={48} className="mx-auto mb-3 opacity-40" />
            <p className="text-lg font-medium">Chưa có đơn hàng nào</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className={`bg-surface rounded-xl border overflow-hidden transition-all duration-500 ${
                  newOrderIds.has(order.id)
                    ? 'border-accent ring-2 ring-accent/30 shadow-lg shadow-accent/20'
                    : 'border-border/50'
                }`}
              >
                {/* Order Header */}
                <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/50">
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <span className="text-xs font-mono text-muted">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                  </div>
                  <span className="text-xs text-muted">
                    {new Date(order.created_at).toLocaleString('vi-VN')}
                  </span>
                </div>

                {/* Order Body */}
                <div className="px-4 py-3 space-y-2">
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                    <div>
                      <span className="text-muted">Khách: </span>
                      <span className="font-semibold">{order.customers?.name || '—'}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-muted">SĐT: </span>
                      <a
                        href={`tel:${order.customers?.phone}`}
                        className="font-semibold text-accent hover:underline inline-flex items-center gap-1"
                      >
                        <Phone size={12} />
                        {order.customers?.phone || '—'}
                      </a>
                    </div>
                    <div>
                      <span className="text-muted">Bàn: </span>
                      <span className="font-semibold">{order.table_number}</span>
                    </div>
                    <div>
                      <span className="text-muted">Quán: </span>
                      <span className="font-semibold">{order.cafes?.name || '—'}</span>
                    </div>
                  </div>

                  {userRole !== 'food_vendor' ? (
                    <div className="space-y-1">
                      {Object.values(
                        order.order_items.reduce<Record<string, { name: string; items: { name: string; qty: number }[] }>>(
                          (acc, oi) => {
                            const vName = oi.menu_items?.vendors?.name ?? 'Không rõ bếp';
                            if (!acc[vName]) acc[vName] = { name: vName, items: [] };
                            acc[vName].items.push({ name: oi.menu_items?.name ?? 'Món', qty: oi.quantity });
                            return acc;
                          },
                          {}
                        )
                      ).map((v) => (
                        <div key={v.name} className="text-sm">
                          <span className="font-semibold text-foreground">🍳 {v.name}: </span>
                          <span className="text-muted">{v.items.map((i) => `${i.name} x${i.qty}`).join(', ')}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-muted">
                      {order.order_items.map((oi, idx) => (
                        <span key={idx}>
                          {oi.menu_items?.name || 'Món'} x{oi.quantity}
                          {idx < order.order_items.length - 1 ? ', ' : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {order.note && (
                    <p className="text-xs text-muted italic">📝 {order.note}</p>
                  )}
                </div>

                {/* Order Footer */}
                <div className="px-4 py-3 bg-gray-50 flex items-center justify-between border-t border-border/50">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-base font-bold text-accent">
                      {userRole === 'food_vendor'
                        ? order.order_items.reduce((s, oi) => s + oi.price * oi.quantity, 0).toLocaleString()
                        : order.total_amount.toLocaleString()}đ
                    </span>
                    {userRole === 'food_vendor' && (
                      <span className="text-xs text-muted">(phần của bếp)</span>
                    )}
                  </div>

                  {order.status === 'PENDING' && userRole !== 'cafe_owner' && (
                    <button
                      onClick={() => handleConfirm(order.id)}
                      disabled={confirmingId === order.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover active:scale-95 transition-all disabled:opacity-60"
                    >
                      {confirmingId === order.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <CheckCircle size={14} />
                      )}
                      Xác nhận đơn
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Load More */}
            {hasMore && (
              <button
                onClick={loadMore}
                disabled={loadingMore}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-border text-sm font-semibold text-muted hover:bg-surface hover:text-foreground active:scale-[0.98] transition-all disabled:opacity-60"
              >
                {loadingMore ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ChevronDown size={16} />
                )}
                {loadingMore ? 'Đang tải...' : 'Tải thêm đơn hàng'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
