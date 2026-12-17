"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function DashTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the row scrolls sideways: keep the open tab in sight.
  useEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={nav} className="relative -mx-5 mt-7 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <div className="flex min-w-max gap-7 border-b border-line">
        {tabs.map((tab) => {
          const on = tab.href === "/dashboard" ? path === "/dashboard" : path.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={`-mb-px flex min-h-11 items-center whitespace-nowrap border-b text-[15px] transition-colors duration-300 focus-visible:-outline-offset-2 ${on ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:text-ink"}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
