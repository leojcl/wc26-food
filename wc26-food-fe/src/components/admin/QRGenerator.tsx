'use client';

import { useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';

interface QRGeneratorProps {
  url: string;
  size?: number;
  onReady?: (canvas: HTMLCanvasElement) => void;
}

export default function QRGenerator({ url, size = 320, onReady }: QRGeneratorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const drawBrandedQR = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scale = 2;
    const padding = 40 * scale;
    const qrSize = size * scale;
    const bottomText = 48 * scale;
    const totalWidth = qrSize + padding * 2;
    const totalHeight = qrSize + padding * 2 + bottomText;

    canvas.width = totalWidth;
    canvas.height = totalHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const gradient = ctx.createLinearGradient(0, 0, totalWidth, totalHeight);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#f0fdf4');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    // Decorative border
    const borderWidth = 4 * scale;
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = borderWidth;
    const r = 24 * scale;
    const bx = borderWidth / 2;
    const by = borderWidth / 2;
    const bw = totalWidth - borderWidth;
    const bh = totalHeight - borderWidth;
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + bw - r, by);
    ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
    ctx.lineTo(bx + bw, by + bh - r);
    ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
    ctx.lineTo(bx + r, by + bh);
    ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
    ctx.lineTo(bx, by + r);
    ctx.quadraticCurveTo(bx, by, bx + r, by);
    ctx.closePath();
    ctx.stroke();

    // Inner accent line
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 2 * scale;
    const i = borderWidth + 6 * scale;
    const iw = totalWidth - i * 2;
    const ih = totalHeight - i * 2;
    const ir = 18 * scale;
    ctx.beginPath();
    ctx.moveTo(i + ir, i);
    ctx.lineTo(i + iw - ir, i);
    ctx.quadraticCurveTo(i + iw, i, i + iw, i + ir);
    ctx.lineTo(i + iw, i + ih - ir);
    ctx.quadraticCurveTo(i + iw, i + ih, i + iw - ir, i + ih);
    ctx.lineTo(i + ir, i + ih);
    ctx.quadraticCurveTo(i, i + ih, i, i + ih - ir);
    ctx.lineTo(i, i + ir);
    ctx.quadraticCurveTo(i, i, i + ir, i);
    ctx.closePath();
    ctx.stroke();

    // Generate QR code onto a temp canvas
    const tempCanvas = document.createElement('canvas');
    await QRCode.toCanvas(tempCanvas, url, {
      width: qrSize,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });

    // Draw QR on main canvas
    ctx.drawImage(tempCanvas, padding, padding, qrSize, qrSize);

    // Center logo circle overlay
    const logoRadius = 30 * scale;
    const cx = totalWidth / 2;
    const cy = padding + qrSize / 2;

    // White circle background
    ctx.beginPath();
    ctx.arc(cx, cy, logoRadius + 6 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Green circle
    ctx.beginPath();
    ctx.arc(cx, cy, logoRadius, 0, Math.PI * 2);
    const logoGradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, logoRadius);
    logoGradient.addColorStop(0, '#22c55e');
    logoGradient.addColorStop(1, '#16a34a');
    ctx.fillStyle = logoGradient;
    ctx.fill();

    // Football emoji in center
    ctx.font = `${32 * scale}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚽', cx, cy);

    // Bottom text
    const textY = padding + qrSize + bottomText / 2 + 8 * scale;
    ctx.font = `bold ${14 * scale}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#16a34a';
    ctx.fillText('Scan để đặt món ⚽', totalWidth / 2, textY);

    if (onReady) onReady(canvas);
  }, [url, size, onReady]);

  useEffect(() => {
    drawBrandedQR();
  }, [drawBrandedQR]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size + 80, height: 'auto' }}
      className="mx-auto"
    />
  );
}
