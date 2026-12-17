"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { setLocaleAction } from "@/app/actions";

/** Three languages side by side, with a fine rule that glides under the chosen one. */
export function LanguageSwitcher({ current }: { current: Locale }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [shown, setShown] = useOptimistic(current);
  const index = LOCALES.indexOf(shown);
  return (
    <div className="relative grid grid-cols-[repeat(3,2.25rem)] text-[13px]" aria-busy={pending}>
      <span
        aria-hidden
        className="absolute bottom-1.5 left-2 h-px w-5 bg-accent transition-transform duration-500 ease-silk motion-reduce:transition-none"
        style={{ transform: `translateX(${index * 2.25}rem)` }}
      />
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() =>
            start(async () => {
              setShown(l);
              await setLocaleAction(l);
              router.refresh();
            })
          }
          className={`min-h-10 transition-colors duration-300 ${l === shown ? "font-semibold text-accent" : "text-muted hover:text-ink"}`}
          aria-pressed={l === shown}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
