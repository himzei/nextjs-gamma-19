import type { Metadata } from "next";
import { Black_Han_Sans, Nanum_Pen_Script, Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import "./globals.css";

const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  subsets: ["latin"],
});

/* Heading fonts used by presentation templates (loaded lazily via unicode ranges, not preloaded). */
const notoSerifKr = Noto_Serif_KR({
  variable: "--font-noto-serif-kr",
  subsets: ["latin"],
  preload: false,
});

const nanumPen = Nanum_Pen_Script({
  variable: "--font-nanum-pen",
  weight: "400",
  subsets: ["latin"],
  preload: false,
});

const blackHanSans = Black_Han_Sans({
  variable: "--font-black-han",
  weight: "400",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "홈 | Gamma UI 클론",
  description: "AI로 프레젠테이션, 문서, 웹 페이지를 만드는 홈 화면 UI 클론",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${notoSansKr.variable} ${notoSerifKr.variable} ${nanumPen.variable} ${blackHanSans.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
