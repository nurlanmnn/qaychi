"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { setLocaleAction } from "@/app/actions";

export function LanguageSwitcher({ current }: { current: Locale }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex rounded-lg border border-line bg-white p-0.5 text-xs font-semibold" aria-busy={pending}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() =>
            start(async () => {
              await setLocaleAction(l);
              router.refresh();
            })
          }
          className={`rounded-md px-2 py-1 transition ${l === current ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
          aria-pressed={l === current}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
