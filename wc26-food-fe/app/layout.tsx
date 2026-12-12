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
      </body>
    </html>
  );
}
