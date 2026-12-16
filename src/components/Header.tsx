import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";
import { logoutAction } from "@/app/actions";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

export async function Header() {
  const { locale, t } = await getI18n();
  const phone = await currentPhone();
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label="Qaychi">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2 text-sm sm:gap-4">
          {phone ? (
            <>
              <Link href="/me" className="hidden text-muted hover:text-ink sm:inline">{t.nav.myBookings}</Link>
              <Link href="/dashboard" className="hidden text-muted hover:text-ink sm:inline">{t.nav.dashboard}</Link>
              <form action={logoutAction}>
                <button className="text-muted hover:text-ink">{t.nav.logout}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/dashboard" className="hidden text-muted hover:text-ink sm:inline">{t.nav.forShops}</Link>
              <Link href="/login" className="font-medium hover:text-accent">{t.nav.login}</Link>
            </>
          )}
          <LanguageSwitcher current={locale} />
        </nav>
      </div>
      {phone && (
        <div className="mx-auto flex max-w-5xl gap-4 px-4 pb-2 text-sm sm:hidden">
          <Link href="/me" className="text-muted hover:text-ink">{t.nav.myBookings}</Link>
          <Link href="/dashboard" className="text-muted hover:text-ink">{t.nav.dashboard}</Link>
        </div>
      )}
    </header>
  );
}
