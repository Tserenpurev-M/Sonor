import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

// cyrillic-ext-д Ө, Ү (U+04E8, U+04AE) багтдаг — заавал оруулна
const montserrat = Montserrat({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-montserrat",
});

const DESCRIPTION = "Улаанбаатарын 204 хороог таны бизнест тохирох байдлаар харьцуулж (ҮСХ 2025, OpenStreetMap), unegui.mn дээрх түрээсийн зарын хайлт руу хөтөлнө.";

export const metadata: Metadata = {
  metadataBase: new URL("https://sonor-ai.vercel.app"),
  title: "Сонор — бизнесээ хаана нээхээ олоорой",
  description: DESCRIPTION,
  applicationName: "Сонор",
  openGraph: { siteName: "Сонор", title: "Сонор — боломжийг сонордуулъя", description: DESCRIPTION, locale: "mn_MN", type: "website" },
};

const THEME_SCRIPT = `try{var t=localStorage.getItem("sonor.theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className={`${montserrat.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Бараан горимыг будахаас өмнө тавина (анивчихгүй). ThemeToggle-ийн THEME_KEY-тэй ижил түлхүүр. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">{children}</body>
    </html>
  );
}
