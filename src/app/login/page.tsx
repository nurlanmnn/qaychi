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
    <div className="mx-auto max-w-sm pt-6 sm:pt-12">
      <div className="card rise p-7">
        <span aria-hidden className="mb-5 flex h-14 w-14 items-center justify-center rounded-[20px] bg-accent-soft text-accent">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M11 18h2" /></svg>
        </span>
        <h1 className="text-3xl font-black tracking-tight">{signup ? t.auth.signupTitle : t.auth.title}</h1>
        <p className="mb-6 mt-1 font-semibold text-muted">{signup ? t.auth.signupSubtitle : t.auth.subtitle}</p>
        <LoginClient t={t} next={next} askRole={askRole} initialRole={role} />
      </div>
    </div>
  );
}
