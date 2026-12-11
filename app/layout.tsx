import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "تیم هوش مصنوعی SchoolFinance",
  description: "اتاق همکاری ChatGPT، Claude و Gemini برای بررسی امن SchoolFinanceApp"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}