import type { Metadata, Viewport } from "next";
import { Geist, Noto_Sans_KR } from "next/font/google";
import "./globals.css";

// MASTER 2절: 영문·숫자는 Geist, 한글은 Noto Sans KR. 빌드 때 받아 같은 도메인에서 내보냅니다.
// 한글 글꼴은 커서 미리 받지 않고, 굵기는 400·500만 씁니다.
const geist = Geist({ subsets: ["latin"], weight: ["400", "500"], display: "swap", variable: "--font-geist" });
const notoSansKr = Noto_Sans_KR({
  weight: ["400", "500"],
  preload: false,
  display: "swap",
  variable: "--font-noto-sans-kr",
});

export const metadata: Metadata = {
  title: "툭",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/apple-touch-icon.png" },
};

// resizes-content: 휴대폰 키보드가 올라오면 화면 높이가 줄어 저장 버튼이 키보드 위에 남습니다(pages/capture.md).
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${geist.variable} ${notoSansKr.variable}`}>
      <body>{children}</body>
    </html>
  );
}
