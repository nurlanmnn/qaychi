"use client";

import { useRouter } from "next/navigation";
import { PhoneOtp } from "@/components/PhoneOtp";
import type { Dict } from "@/lib/i18n/az";

export function LoginClient({ t, next }: { t: Dict; next: string }) {
  const router = useRouter();
  return (
    <PhoneOtp
      t={t}
      onVerified={() => {
        router.replace(next);
        router.refresh();
      }}
    />
  );
}
