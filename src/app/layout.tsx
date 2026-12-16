import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { Header } from "@/components/Header";
import { getI18n } from "@/lib/i18n/server";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "latin-ext", "cyrillic"] });

export const viewport: Viewport = { themeColor: "#f3f1f8" };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: `Qaychi · ${t.brand.tagline}`, template: "%s · Qaychi" }, description: t.home.subtitle };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Header />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pb-16">{children}</main>
        <footer className="py-8 text-center text-xs font-semibold text-muted">
          © {new Date().getFullYear()} Qaychi · {t.brand.tagline}
        </footer>
      </body>
    </html>
  );
}
