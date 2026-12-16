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
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{ctx.shop.name}</h1>
          <p className="text-sm text-muted">
            {t.dash.publicLink}:{" "}
            <Link href={`/s/${ctx.shop.slug}`} className="text-accent hover:underline">/s/{ctx.shop.slug}</Link>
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
        <p className="rounded-lg bg-white px-3 py-2 text-sm text-muted">{t.dash.barberView}</p>
      )}
      {children}
    </div>
  );
}
