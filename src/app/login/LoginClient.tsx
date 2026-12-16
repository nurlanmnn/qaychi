"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhoneOtp } from "@/components/PhoneOtp";
import type { Dict } from "@/lib/i18n/az";

export type Role = "customer" | "shop";

/** Phone login, with a customer / barbershop choice that decides where you land. */
export function LoginClient({ t, next, askRole, initialRole }: { t: Dict; next: string; askRole: boolean; initialRole: Role }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const roles: { id: Role; label: string }[] = [
    { id: "customer", label: t.auth.roleCustomer },
    { id: "shop", label: t.auth.roleShop },
  ];
  const target = askRole ? (role === "shop" ? "/dashboard" : "/me") : next || "/me";

  return (
    <>
      {askRole && (
        <div className="mb-6">
          <div role="radiogroup" aria-label={t.auth.title} className="relative grid grid-cols-2 rounded-2xl bg-paper p-1">
            <span
              aria-hidden
              className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-white shadow-[0_4px_14px_-6px_rgb(60_40_140/0.35)] transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none"
              style={{ transform: role === "shop" ? "translateX(100%)" : "none" }}
            />
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={role === r.id}
                onClick={() => setRole(r.id)}
                className={`relative z-10 rounded-xl px-2 py-2.5 text-sm font-extrabold leading-tight transition-colors duration-300 ${role === r.id ? "text-ink" : "text-muted hover:text-ink"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <p key={role} className="rise mt-3 text-sm font-semibold text-muted">{role === "shop" ? t.auth.shopHint : t.auth.customerHint}</p>
        </div>
      )}
      <PhoneOtp
        t={t}
        onVerified={() => {
          router.replace(target);
          router.refresh();
        }}
      />
    </>
  );
}
