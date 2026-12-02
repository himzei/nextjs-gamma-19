import type { Metadata } from "next";
import {
  Black_Han_Sans,
  Do_Hyeon,
  Gowun_Dodum,
  Jua,
  Nanum_Myeongjo,
  Nanum_Pen_Script,
  Noto_Sans_KR,
  Noto_Serif_KR,
} from "next/font/google";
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

/* Extra faces offered by the slide editor's font menu. */
const nanumMyeongjo = Nanum_Myeongjo({ variable: "--font-nanum-myeongjo", weight: ["400", "700"], subsets: ["latin"], preload: false });
const gowunDodum = Gowun_Dodum({ variable: "--font-gowun-dodum", weight: "400", subsets: ["latin"], preload: false });
const doHyeon = Do_Hyeon({ variable: "--font-do-hyeon", weight: "400", subsets: ["latin"], preload: false });
const jua = Jua({ variable: "--font-jua", weight: "400", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: "홈 | Gamma UI 클론",
  description: "AI로 프레젠테이션, 문서, 웹 페이지를 만드는 홈 화면 UI 클론",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${notoSansKr.variable} ${notoSerifKr.variable} ${nanumPen.variable} ${blackHanSans.variable} ${nanumMyeongjo.variable} ${gowunDodum.variable} ${doHyeon.variable} ${jua.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
