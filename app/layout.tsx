import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

// cyrillic-ext-д Ө, Ү (U+04E8, U+04AE) багтдаг — заавал оруулна
const montserrat = Montserrat({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  title: "Байршил AI — бизнесээ хаана нээхээ олоорой",
  description: "Улаанбаатарын 204 хороог таны бизнест тохирох байдлаар харьцуулж (ҮСХ 2025, OpenStreetMap), unegui.mn дээрх түрээсийн зарын хайлт руу хөтөлнө.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className={`${montserrat.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">{children}</body>
    </html>
  );
}
