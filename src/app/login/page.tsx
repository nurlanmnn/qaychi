import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { currentPhone } from "@/lib/session";
import { LoginClient, type Role } from "./LoginClient";

export const metadata: Metadata = { title: "Login" };

function safeNext(v: string | string[] | undefined) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.includes("\\") ? s : "";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const signup = sp.new === "1";
  // Coming from a specific page (a booking, a payment) means we know where to go back to.
  const askRole = !signup && (next === "" || next === "/dashboard" || next === "/me");
  const role: Role = signup || next === "/dashboard" || sp.as === "shop" ? "shop" : "customer";
  if (await currentPhone()) redirect(next || (role === "shop" ? "/dashboard" : "/me"));
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-md sm:pt-6">
      <h1 className="title">{signup ? t.auth.signupTitle : t.auth.title}</h1>
      <p className="mb-8 mt-3 text-[17px] leading-relaxed text-muted">{signup ? t.auth.signupSubtitle : t.auth.subtitle}</p>
      <LoginClient t={t} next={next} askRole={askRole} initialRole={role} />
    </div>
  );
}
