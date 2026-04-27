export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center min-h-dvh px-6 text-center bg-gradient-to-br from-green-600 to-green-800">
      <div className="max-w-sm mx-auto">
        <div className="text-5xl mb-4">⚽</div>
        <h1 className="text-3xl font-bold text-white tracking-tight mb-2">
          Cày WC 2026 Cùng Bạn
        </h1>
        <p className="text-green-100 text-base mb-8">
          Gọi món siêu tốc. Cháy hết mình cùng World Cup 2026! <br />
          Quét QR để bắt đầu.
        </p>
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/20">
          <div className="text-4xl mb-3">📱</div>
          <p className="text-white/90 text-sm font-medium">
            Quét mã QR trên bàn để xem thực đơn và đặt món ngay
          </p>
        </div>
        <p className="text-green-200/60 text-xs mt-8">
          Đối tác FIFA World Cup 2026™
        </p>
      </div>
    </div>
  );
}
