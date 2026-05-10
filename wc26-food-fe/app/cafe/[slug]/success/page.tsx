'use client';

import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { CheckCircle, ArrowLeft } from 'lucide-react';
import { Suspense } from 'react';

function SuccessContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.slug as string;
  const orderId = searchParams.get('order');
  const table = searchParams.get('table') || '';

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
      <div className="max-w-sm mx-auto">
        {/* Success Animation */}
        <div className="relative mb-6">
          <div className="w-24 h-24 mx-auto bg-accent-light rounded-full flex items-center justify-center animate-[bounce_1s_ease-in-out]">
            <CheckCircle size={48} className="text-accent" strokeWidth={2} />
          </div>
        </div>

        <h1 className="text-2xl font-bold mb-2">Đặt Món Thành Công! 🎉</h1>
        <p className="text-muted text-base mb-2">
          Đơn đang được chuẩn bị. Ngồi xuống và cháy cùng trận đấu thôi!
        </p>

        {orderId && (
          <p className="text-xs text-muted/70 font-mono mb-8">
            Mã đơn #{orderId.slice(0, 8).toUpperCase()}
          </p>
        )}

        {/* Fun WC26 touch */}
        <div className="bg-accent-light/50 rounded-2xl p-5 mb-8">
          <div className="text-3xl mb-2">⚽🏆</div>
          <p className="text-sm font-medium text-green-800">
            Đồ ăn sẽ lên trước khi bàn thắng tiếp theo! ⚡
          </p>
        </div>

        <button
          onClick={() => router.push(`/cafe/${slug}${table ? `?table=${encodeURIComponent(table)}` : ''}`)}
          className="inline-flex items-center gap-2 bg-accent hover:bg-accent-hover text-white font-semibold px-6 py-3.5 rounded-xl active:scale-95 transition-all"
        >
          <ArrowLeft size={18} />
          Gọi Thêm Món
        </button>
      </div>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-dvh">
          <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
