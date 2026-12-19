import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-700.css";
import "@fontsource/ibm-plex-sans-arabic/latin-400.css";
import "@fontsource/ibm-plex-sans-arabic/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "نظام إدارة — مفروشات عثمان خروشة",
  description: "نظام إدارة الطلبيات والمنجرة والمخازن والمالية لشركة مفروشات عثمان خروشة",
  metadataBase: new URL("https://othman-kharousheh.vercel.app"),
  openGraph: { title: "مفروشات عثمان خروشة — نظام الإدارة", description: "نظام إدارة الطلبيات والمنجرة والمخازن والمالية", siteName: "Kharoshah Furniture", locale: "ar", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
