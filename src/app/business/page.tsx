import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.nav.forShops, description: t.business.subtitle };
}

/** Landing page for barbershop owners who arrive for the first time. */
export default async function BusinessPage() {
  const { t } = await getI18n();
  const loggedIn = !!(await currentPhone());
  const start = loggedIn ? "/dashboard" : "/login?next=/dashboard&new=1";

  return (
    <div className="space-y-16 sm:space-y-24">
      <section className="text-center sm:pt-8">
        <h1 className="mx-auto max-w-3xl font-display text-[2.5rem] leading-[1.12] tracking-[-0.02em] text-balance sm:text-[4.125rem]">{t.business.title}</h1>
        <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-muted text-pretty">{t.business.subtitle}</p>
        <div className="mt-9 flex flex-col items-center gap-5">
          <Link href={start} className="btn">{loggedIn ? t.business.open : t.business.cta}</Link>
          {!loggedIn && (
            <p className="text-[15px] text-muted">
              {t.business.haveAccount}{" "}
              <Link href="/login?next=/dashboard" className="link">{t.nav.login}</Link>
            </p>
          )}
        </div>
      </section>

      <ul>
        {t.business.features.map((f) => (
          <li key={f.title} className="grid gap-2 border-t border-line py-8 md:grid-cols-2 md:gap-12">
            <h2 className="section-title text-balance">{f.title}</h2>
            <p className="max-w-prose text-[17px] leading-relaxed text-muted">{f.text}</p>
          </li>
        ))}
      </ul>

      <section className="rounded-3xl bg-accent p-8 text-paper sm:p-12">
        <h2 className="font-display text-[1.75rem] leading-tight tracking-[-0.01em] sm:text-4xl">{t.business.stepsTitle}</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-10">
          {t.business.steps.map((s, i) => (
            <li key={s} className="flex items-baseline gap-4 border-t border-white/25 pt-5 leading-relaxed">
              <span className="font-display text-3xl leading-none text-brass">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <Link href={start} className="btn mt-10 bg-brass text-accent hover:bg-paper">{loggedIn ? t.business.open : t.business.cta}</Link>
      </section>
    </div>
  );
}
