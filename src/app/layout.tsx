import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maripur Adda TMS — Goods Transport & Khata Manager",
  description:
    "Transport management system for goods transporters at Maripur Truck Adda, Karachi: Bilty, Dispatch, Delivery, Party Khata, and Cashbook.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
