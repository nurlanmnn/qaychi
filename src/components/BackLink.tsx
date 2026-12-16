"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * Returns to the previous page, keeping its search and scroll position.
 * Someone who opened a shared link has no earlier page here, so they go to `fallback`.
 */
export function BackLink({ label, fallback = "/" }: { label: string; fallback?: string }) {
  const router = useRouter();
  return (
    <Link
      href={fallback}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        // canGoBack only counts pages of this site.
        const nav = (window as { navigation?: { canGoBack: boolean } }).navigation;
        if (!nav?.canGoBack) return;
        e.preventDefault();
        router.back();
      }}
      className="group press -ml-1 inline-flex min-h-11 items-center gap-2 pr-3 text-[15px] text-muted hover:text-accent"
    >
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-400 ease-silk group-hover:-translate-x-0.5 motion-reduce:transition-none">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      {label}
    </Link>
  );
}
