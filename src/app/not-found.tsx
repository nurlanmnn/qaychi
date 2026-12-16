import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="py-16 text-center">
      <h1 className="title">{t.common.notFound}</h1>
      <Link href="/" className="btn mt-8">{t.nav.home}</Link>
    </div>
  );
}
