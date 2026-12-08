import type { Metadata, Viewport } from "next";
import { Noto_Serif_KR } from "next/font/google";
import "./globals.css";

// 화면 제목에만 쓰는 세리프. 한글 글꼴이 커서 미리 받지 않습니다(MASTER 2절).
const serif = Noto_Serif_KR({
  weight: "500",
  preload: false,
  display: "swap",
  variable: "--font-noto-serif",
});

export const metadata: Metadata = {
  title: "흩어진 메모장",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#ecbe32", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={serif.variable}>
      <body>{children}</body>
    </html>
  );
}
