import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";
import { logoutAction } from "@/app/actions";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

const navLink = "press rounded-full px-3 py-2 font-bold text-muted hover:bg-white hover:text-ink";

export async function Header() {
  const { locale, t } = await getI18n();
  const phone = await currentPhone();
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 rounded-full border border-white/70 bg-white/70 py-2 pl-4 pr-2 shadow-[0_8px_30px_-18px_rgb(60_40_140/0.35)] backdrop-blur-xl backdrop-saturate-150">
        <Link href="/" aria-label="Qaychi" className="press">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          {phone ? (
            <>
              <Link href="/me" className={`hidden sm:inline-flex ${navLink}`}>{t.nav.myBookings}</Link>
              <Link href="/dashboard" className={`hidden sm:inline-flex ${navLink}`}>{t.nav.dashboard}</Link>
              <form action={logoutAction}>
                <button className={navLink}>{t.nav.logout}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/dashboard" className={`hidden sm:inline-flex ${navLink}`}>{t.nav.forShops}</Link>
              <Link href="/login" className="press rounded-full bg-ink px-4 py-2 font-extrabold text-white hover:bg-accent">{t.nav.login}</Link>
            </>
          )}
          <LanguageSwitcher current={locale} />
        </nav>
      </div>
      {phone && (
        <div className="mx-auto mt-2 flex max-w-5xl gap-1 px-1 text-sm sm:hidden">
          <Link href="/me" className={navLink}>{t.nav.myBookings}</Link>
          <Link href="/dashboard" className={navLink}>{t.nav.dashboard}</Link>
        </div>
      )}
    </header>
  );
}
