import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffContext } from "@/lib/access";
import { getI18n } from "@/lib/i18n/server";
import { DashTabs } from "./DashTabs";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const ctx = await getStaffContext();
  if (!ctx.phone) redirect("/login?next=/dashboard");
  const { t } = await getI18n();
  if (!ctx.shop) return <>{children}</>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 pt-2">
        <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-accent text-2xl font-black text-white">
          {ctx.shop.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-black tracking-tight">{ctx.shop.name}</h1>
          <p className="text-sm font-semibold text-muted">
            {t.dash.publicLink}:{" "}
            <Link href={`/s/${ctx.shop.slug}`} className="font-bold text-accent hover:underline">/s/{ctx.shop.slug}</Link>
          </p>
        </div>
      </div>
      {ctx.isOwner ? (
        <DashTabs
          tabs={[
            { href: "/dashboard", label: t.dash.tabs.appointments },
            { href: "/dashboard/barbers", label: t.dash.tabs.barbers },
            { href: "/dashboard/services", label: t.dash.tabs.services },
            { href: "/dashboard/hours", label: t.dash.tabs.hours },
            { href: "/dashboard/settings", label: t.dash.tabs.settings },
          ]}
        />
      ) : (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-muted">{t.dash.barberView}</p>
      )}
      {children}
    </div>
  );
}
