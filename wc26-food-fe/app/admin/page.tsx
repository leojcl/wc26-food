'use client';

import { useEffect, useState, useCallback } from 'react';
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
} from 'lucide-react';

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
  order_items: { quantity: number; price: number; menu_items: { name: string } | null }[];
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
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from('orders')
      .select(`
        *,
        customers ( name, phone ),
        cafes ( name ),
        order_items ( quantity, price, menu_items ( name ) )
      `)
      .order('created_at', { ascending: false })
      .limit(50);

    if (fetchError) {
      setError('Tải đơn hàng thất bại');
    } else {
      setOrders((data as OrderWithDetails[]) || []);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleConfirm = async (orderId: string) => {
    setConfirmingId(orderId);

    const { error: updateError } = await supabase
      .from('orders')
      .update({ status: 'CONFIRMED' })
      .eq('id', orderId);

    if (!updateError) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'CONFIRMED' } : o))
      );
    }

    setConfirmingId(null);
  };

  const totalRevenue = orders
    .filter((o) => o.status === 'CONFIRMED')
    .reduce((sum, o) => sum + o.total_amount, 0);

  const pendingCount = orders.filter((o) => o.status === 'PENDING').length;
  const confirmedCount = orders.filter((o) => o.status === 'CONFIRMED').length;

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
            <h1 className="text-lg font-bold">Quản Lý Đơn Hàng</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push('/admin/qr')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-accent text-accent text-sm font-semibold hover:bg-accent/5 active:scale-95 transition-all"
            >
              <QrCode size={16} />
              Tạo QR Cafe
            </button>
            <button
              onClick={() => fetchOrders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover active:scale-95 transition-all disabled:opacity-60"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
              Làm mới
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-5 space-y-5">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <DollarSign size={20} className="text-green-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Doanh thu (Đã xác nhận)</p>
              <p className="text-lg font-bold text-green-600">
                {totalRevenue.toLocaleString()}đ
              </p>
            </div>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center shrink-0">
              <Clock size={20} className="text-yellow-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Đang chờ</p>
              <p className="text-lg font-bold text-yellow-600">{pendingCount}</p>
            </div>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <Package size={20} className="text-green-600" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted">Đã xác nhận</p>
              <p className="text-lg font-bold text-green-600">{confirmedCount}</p>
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
                className="bg-surface rounded-xl border border-border/50 overflow-hidden"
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
                  {/* Customer & Cafe */}
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                    <div>
                      <span className="text-muted">Khách: </span>
                      <span className="font-semibold">
                        {order.customers?.name || '—'}
                      </span>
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
                      <span className="font-semibold">
                        {order.cafes?.name || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Order Items */}
                  <div className="text-sm text-muted">
                    {order.order_items.map((oi, idx) => (
                      <span key={idx}>
                        {oi.menu_items?.name || 'Món'} x{oi.quantity}
                        {idx < order.order_items.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </div>

                  {order.note && (
                    <p className="text-xs text-muted italic">📝 {order.note}</p>
                  )}
                </div>

                {/* Order Footer */}
                <div className="px-4 py-3 bg-gray-50 flex items-center justify-between border-t border-border/50">
                  <span className="text-base font-bold text-accent">
                    {order.total_amount.toLocaleString()}đ
                  </span>

                  {order.status === 'PENDING' && (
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
          </div>
        )}
      </div>
    </div>
  );
}
