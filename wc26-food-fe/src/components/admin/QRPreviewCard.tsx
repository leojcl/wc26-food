'use client';

import { useRef, useCallback } from 'react';
import { Download, MapPin, Link2, CheckCircle2 } from 'lucide-react';
import QRGenerator from './QRGenerator';

interface QRPreviewCardProps {
  cafeName: string;
  cafeLocation: string;
  cafeSlug: string;
  qrUrl: string;
}

export default function QRPreviewCard({
  cafeName,
  cafeLocation,
  cafeSlug,
  qrUrl,
}: QRPreviewCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement) => {
    canvasRef.current = canvas;
  }, []);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `qr-${cafeSlug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Success banner */}
      <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
        <CheckCircle2 size={20} className="text-green-600 shrink-0" />
        <div>
          <p className="text-sm font-bold text-green-800">QR đã tạo thành công!</p>
          <p className="text-xs text-green-600">Tải về và in để đặt tại quán</p>
        </div>
      </div>

      {/* Cafe info */}
      <div className="text-center space-y-1">
        <h3 className="text-xl font-bold text-foreground">{cafeName}</h3>
        {cafeLocation && (
          <div className="flex items-center justify-center gap-1 text-sm text-muted">
            <MapPin size={14} />
            <span>{cafeLocation}</span>
          </div>
        )}
      </div>

      {/* QR Code */}
      <div className="flex justify-center">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-border/50">
          <QRGenerator url={qrUrl} size={280} onReady={handleCanvasReady} />
        </div>
      </div>

      {/* URL display */}
      <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-4 py-3 border border-border/50">
        <Link2 size={16} className="text-muted shrink-0" />
        <p className="text-xs font-mono text-muted break-all">{qrUrl}</p>
      </div>

      {/* Download button */}
      <button
        onClick={handleDownload}
        className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl
          bg-green-600 text-white text-base font-bold
          hover:bg-green-700 active:scale-[0.98] transition-all
          shadow-lg shadow-green-600/20"
      >
        <Download size={18} />
        Tải QR
      </button>
    </div>
  );
}
