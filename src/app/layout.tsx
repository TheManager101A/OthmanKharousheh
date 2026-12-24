import type { Metadata } from "next";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-700.css";
import "@fontsource/ibm-plex-sans-arabic/latin-400.css";
import "@fontsource/ibm-plex-sans-arabic/latin-700.css";
import "./globals.css";
import { cookies } from "next/headers";
import { Translator } from "@/components/lang";

export const metadata: Metadata = {
  title: "نظام إدارة — مفروشات عثمان خروشة",
  description: "نظام إدارة الطلبيات والمنجرة والمخازن والمالية لشركة مفروشات عثمان خروشة",
  metadataBase: new URL("https://othman-kharousheh.vercel.app"),
  openGraph: { title: "مفروشات عثمان خروشة — نظام الإدارة", description: "نظام إدارة الطلبيات والمنجرة والمخازن والمالية", siteName: "Kharoshah Furniture", locale: "ar", type: "website" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = (await cookies()).get("kh_lang")?.value === "he" ? "he" : "ar";
  return (
    <html lang={lang} dir="rtl">
      <body>{children}<Translator lang={lang} /></body>
    </html>
  );
}
