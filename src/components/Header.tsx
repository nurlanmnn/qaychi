import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";
import { logoutAction } from "@/app/actions";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { MobileTabs } from "./MobileTabs";

const navLink = "press inline-flex min-h-10 items-center px-2 font-semibold text-ink hover:text-accent sm:px-3";

export async function Header() {
  const { locale, t } = await getI18n();
  const phone = await currentPhone();
  return (
    <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-5 sm:h-[4.5rem] sm:px-8">
        <Link href="/" aria-label="Qaychi" className="press">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-[15px] sm:gap-2">
          {phone ? (
            <>
              <Link href="/me" className={`max-sm:hidden ${navLink}`}>{t.nav.myBookings}</Link>
              <Link href="/dashboard" className={`max-sm:hidden ${navLink}`}>{t.nav.dashboard}</Link>
              <form action={logoutAction}>
                <button className={navLink}>{t.nav.logout}</button>
              </form>
            </>
          ) : (
            <Link href="/business" className={`max-sm:hidden ${navLink}`}>{t.nav.forShops}</Link>
          )}
          <LanguageSwitcher current={locale} />
          {!phone && <Link href="/login" className="btn btn-sm ml-1 sm:ml-3">{t.nav.login}</Link>}
        </nav>
      </div>
      {phone && <MobileTabs labels={{ home: t.nav.home, me: t.nav.myBookings, dash: t.nav.dashboard }} />}
    </header>
  );
}
