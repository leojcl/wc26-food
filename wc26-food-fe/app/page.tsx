export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center min-h-dvh px-6 text-center bg-gradient-to-br from-green-600 to-green-800">
      <div className="max-w-sm mx-auto">
        <div className="text-5xl mb-4">⚽🍔</div>
        <h1 className="text-3xl font-bold text-white tracking-tight mb-2">
          WC26 Food
        </h1>
        <p className="text-green-100 text-base mb-8">
          Order fast. Watch more. <br />
          Scan the QR code at your table to get started.
        </p>
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/20">
          <div className="text-4xl mb-3">📱</div>
          <p className="text-white/90 text-sm font-medium">
            Scan the QR code on your table to view the menu and place your order
          </p>
        </div>
        <p className="text-green-200/60 text-xs mt-8">
          FIFA World Cup 2026™ Partner
        </p>
      </div>
    </div>
  );
}
