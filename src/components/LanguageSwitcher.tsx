"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { setLocaleAction } from "@/app/actions";

/** Segmented control with a thumb that glides to the chosen language. */
export function LanguageSwitcher({ current }: { current: Locale }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [shown, setShown] = useOptimistic(current);
  const index = LOCALES.indexOf(shown);
  return (
    <div
      className="relative grid grid-cols-3 rounded-full bg-paper p-1 text-xs font-extrabold"
      style={{ width: `${LOCALES.length * 2.6 + 0.5}rem` }}
      aria-busy={pending}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-ink shadow-sm transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none"
        style={{ width: "2.6rem", transform: `translateX(${index * 100}%)` }}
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
          className={`relative z-10 rounded-full py-1.5 transition-colors duration-300 ${l === shown ? "text-white" : "text-muted hover:text-ink"}`}
          aria-pressed={l === shown}
        >
          {LOCALE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
