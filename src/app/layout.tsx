import type { Metadata, Viewport } from "next";
import { Noto_Serif_Display, Onest } from "next/font/google";
import { Header } from "@/components/Header";
import { getI18n } from "@/lib/i18n/server";
import "./globals.css";

const onest = Onest({ variable: "--font-onest", subsets: ["latin", "latin-ext", "cyrillic"] });
const display = Noto_Serif_Display({ variable: "--font-noto-serif-display", subsets: ["latin", "latin-ext", "cyrillic"] });

export const viewport: Viewport = { themeColor: "#ffffff" };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: `Qaychi · ${t.brand.tagline}`, template: "%s · Qaychi" }, description: t.home.subtitle };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${onest.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-8 sm:px-8 sm:pb-24 sm:pt-12">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-5 pb-28 sm:px-8 sm:pb-10">
          <p className="border-t border-line pt-6 text-sm text-muted">© {new Date().getFullYear()} Qaychi. {t.brand.tagline}</p>
        </footer>
      </body>
    </html>
  );
}
