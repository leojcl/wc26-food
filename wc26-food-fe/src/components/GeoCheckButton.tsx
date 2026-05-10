'use client';

import { useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { getDistance } from '@/src/lib/getDistance';

const GEO_RADIUS_METERS = 200;

type GeoState = 'idle' | 'checking';

interface GeoCheckButtonProps {
  cafeLat: number | null;
  cafeLng: number | null;
  onBeforeGeoCheck: () => boolean;
  onConfirmed: (coords?: { lat: number; lng: number }) => void;
  submitting: boolean;
  disabled?: boolean;
}

export default function GeoCheckButton({
  cafeLat,
  cafeLng,
  onBeforeGeoCheck,
  onConfirmed,
  submitting,
  disabled = false,
}: GeoCheckButtonProps) {
  const [geoState, setGeoState] = useState<GeoState>('idle');
  const [geoError, setGeoError] = useState<string | null>(null);

  const handleClick = () => {
    if (disabled || submitting || geoState === 'checking') return;

    if (!onBeforeGeoCheck()) return;

    if (cafeLat === null || cafeLng === null) {
      onConfirmed(undefined);
      return;
    }

    if (!navigator.geolocation) {
      setGeoError('Trình duyệt không hỗ trợ GPS. Vui lòng thử trình duyệt khác.');
      return;
    }

    setGeoState('checking');
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const distance = getDistance(latitude, longitude, cafeLat, cafeLng);
        setGeoState('idle');
        if (distance <= GEO_RADIUS_METERS) {
          onConfirmed({ lat: latitude, lng: longitude });
        } else {
          setGeoError(
            `Bạn đang ở cách quán ${Math.round(distance)}m. Vui lòng đến quán để đặt món!`,
          );
        }
      },
      (error) => {
        setGeoState('idle');
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError('Để đơn hàng được giao đến bạn siêu tốc, vui lòng bật GPS và cho phép truy cập vị trí tại quán!');
        } else if (error.code === error.TIMEOUT) {
          setGeoError('Không lấy được tín hiệu GPS. Vui lòng thử lại.');
        } else {
          setGeoError('Không xác định được vị trí. Vui lòng thử lại.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const isChecking = geoState === 'checking';
  const isDisabled = disabled || submitting || isChecking;

  return (
    <div className="space-y-2">
      {geoError && (
        <div className="flex items-start gap-2 bg-red-50 text-red-600 text-sm font-medium px-4 py-3 rounded-xl">
          <MapPin size={16} className="shrink-0 mt-0.5" />
          <span>{geoError}</span>
        </div>
      )}
      <button
        type="button"
        onClick={handleClick}
        disabled={isDisabled}
        className="w-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white font-bold text-base py-4 rounded-2xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            Đang đặt món...
          </>
        ) : isChecking ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            Đang kiểm tra vị trí...
          </>
        ) : (
          'Đặt Món Ngay 🚀'
        )}
      </button>
    </div>
  );
}
