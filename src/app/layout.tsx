import type { Metadata } from "next";
import { Noto_Sans_Arabic } from "next/font/google";
import { getServerLocale } from "@/lib/i18n/server";
import { I18nProvider } from "@/components/i18n-provider";
import "./globals.css";

const notoSansArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-urdu",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Maripur Adda TMS — Goods Transport & Khata Manager",
  description:
    "Transport management system for goods transporters at Maripur Truck Adda, Karachi: Bilty, Dispatch, Delivery, Party Khata, and Cashbook.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();

  return (
    <html
      lang={locale}
      dir="ltr"
      className={notoSansArabic.variable}
    >
      <body
        className={`min-h-screen ${locale === "ur" ? "font-urdu leading-relaxed" : "font-sans"}`}
      >
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
