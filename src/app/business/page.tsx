import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.nav.forShops, description: t.business.subtitle };
}

const ICONS = [
  "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  "M7 3v3M17 3v3M4 8.5h16M9 14l2 2 4-4M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5Z",
  "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
];
const TINTS = ["bg-accent-soft text-accent", "bg-[#ffe6ef] text-[#a3164a]", "bg-[#dff5ec] text-ok"];

/** Landing page for barbershop owners who arrive for the first time. */
export default async function BusinessPage() {
  const { t } = await getI18n();
  const loggedIn = !!(await currentPhone());
  const start = loggedIn ? "/dashboard" : "/login?next=/dashboard&new=1";

  return (
    <div className="space-y-14">
      <section className="pt-8 text-center sm:pt-14">
        <h1 className="mx-auto max-w-2xl text-[2.5rem] font-black leading-[1.05] tracking-tight text-balance sm:text-6xl">{t.business.title}</h1>
        <p className="mx-auto mt-4 max-w-lg text-lg font-semibold text-muted text-pretty">{t.business.subtitle}</p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <Link href={start} className="btn px-8 text-base">{loggedIn ? t.business.open : t.business.cta}</Link>
          {!loggedIn && (
            <p className="text-sm font-semibold text-muted">
              {t.business.haveAccount}{" "}
              <Link href="/login?next=/dashboard" className="font-extrabold text-accent hover:underline">{t.nav.login}</Link>
            </p>
          )}
        </div>
      </section>

      <ul className="grid gap-4 md:grid-cols-3">
        {t.business.features.map((f, i) => (
          <li key={f.title} className="card p-6">
            <span aria-hidden className={`mb-4 flex h-12 w-12 items-center justify-center rounded-[18px] ${TINTS[i]}`}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d={ICONS[i]} />
              </svg>
            </span>
            <h2 className="text-lg font-black">{f.title}</h2>
            <p className="mt-1 font-semibold text-muted">{f.text}</p>
          </li>
        ))}
      </ul>

      <section className="rounded-[32px] bg-ink p-7 text-white sm:p-10">
        <h2 className="text-2xl font-black tracking-tight sm:text-3xl">{t.business.stepsTitle}</h2>
        <ol className="mt-6 grid gap-3 md:grid-cols-3">
          {t.business.steps.map((s, i) => (
            <li key={s} className="flex items-center gap-4 rounded-3xl bg-white/10 p-4 font-bold">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-lg font-black text-ink">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <Link href={start} className="press mt-7 inline-flex min-h-12 items-center rounded-full bg-white px-7 font-extrabold text-ink hover:bg-accent-soft">
          {loggedIn ? t.business.open : t.business.cta}
        </Link>
      </section>
    </div>
  );
}
