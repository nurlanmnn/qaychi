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
    <div className="space-y-10">
      <div>
        <h1 className="title">{ctx.shop.name}</h1>
        <p className="mt-2 text-[15px] text-muted">
          {t.dash.publicLink}: <Link href={`/s/${ctx.shop.slug}`} className="link">/s/{ctx.shop.slug}</Link>
        </p>
        {ctx.isOwner ? (
          <DashTabs
            tabs={[
              { href: "/dashboard", label: t.dash.tabs.appointments },
              { href: "/dashboard/barbers", label: t.dash.tabs.barbers },
              { href: "/dashboard/photos", label: t.dash.tabs.photos },
              { href: "/dashboard/services", label: t.dash.tabs.services },
              { href: "/dashboard/hours", label: t.dash.tabs.hours },
              { href: "/dashboard/settings", label: t.dash.tabs.settings },
            ]}
          />
        ) : (
          <>
            <p className="note mt-6 bg-wash text-muted">{t.dash.barberView}</p>
            <DashTabs
              tabs={[
                { href: "/dashboard", label: t.dash.tabs.appointments },
                { href: "/dashboard/photos", label: t.dash.tabs.photos },
              ]}
            />
          </>
        )}
      </div>
      {children}
    </div>
  );
}
