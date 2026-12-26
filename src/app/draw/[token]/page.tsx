import { TabletCanvas } from "@/components/tablet-canvas";

export const metadata = { title: "الرسم — مفروشات خروشة" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

/** صفحة الرسم على الجهاز اللوحي (بتنفتح من الـ QR بدون تسجيل دخول، بالرمز بس). */
export default async function DrawPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TabletCanvas token={token} />;
}
