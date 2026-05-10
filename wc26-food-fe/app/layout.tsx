import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "World Cup 2026 | Gọi Món Nhanh, Xem lịch thi đấu cũng nhanh.",
  description: "Đặt đồ ăn qua QR code tại quán cà phê mùa World Cup 2026",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-background text-foreground">
        <noscript>
          <div style={{ padding: 24, textAlign: 'center', fontFamily: 'system-ui' }}>
            <p>JavaScript is required. Please enable JavaScript and reload.</p>
          </div>
        </noscript>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('error', function(e) {
                console.error('[LOAD ERROR]', e.message, e.filename);
                var root = document.getElementById('__next');
                if (root && root.innerHTML.trim() === '') {
                  root.innerHTML = '<div style="min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:system-ui">' +
                    '<div style="font-size:48px;margin-bottom:16px">⚠️</div>' +
                    '<h1 style="font-size:18px;font-weight:700;margin-bottom:8px">Trang chưa tải được</h1>' +
                    '<p style="color:#666;font-size:13px;margin-bottom:16px">Lỗi: ' + e.message + '</p>' +
                    '<button onclick="location.reload()" style="background:#16a34a;color:#fff;font-weight:600;padding:10px 20px;border-radius:10px;border:none;cursor:pointer">Tải lại</button>' +
                    '</div>';
                }
              });
              setTimeout(function() {
                var root = document.getElementById('__next');
                if (root && root.innerHTML.trim() === '') {
                  root.innerHTML = '<div style="min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:system-ui">' +
                    '<div style="font-size:48px;margin-bottom:16px">⏳</div>' +
                    '<h1 style="font-size:18px;font-weight:700;margin-bottom:8px">Đang tải...</h1>' +
                    '<p style="color:#666;font-size:13px;margin-bottom:16px">Nếu trang không hiện sau vài giây, nhấn Tải lại.</p>' +
                    '<button onclick="location.reload()" style="background:#16a34a;color:#fff;font-weight:600;padding:10px 20px;border-radius:10px;border:none;cursor:pointer">Tải lại</button>' +
                    '</div>';
                }
              }, 5000);
            `,
          }}
        />
      </body>
    </html>
  );
}
