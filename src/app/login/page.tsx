import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = { title: "Login" };

function safeNext(v: string | string[] | undefined) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  if (await currentPhone()) redirect(next);
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-sm">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">{t.auth.title}</h1>
        <p className="mb-5 mt-1 text-sm text-muted">{t.auth.subtitle}</p>
        <LoginClient t={t} next={next} />
      </div>
    </div>
  );
}
