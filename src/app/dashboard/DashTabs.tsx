"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function DashTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 rounded-full bg-white p-1 shadow-[0_8px_24px_-16px_rgb(60_40_140/0.35)]">
        {tabs.map((tab) => {
          const on = tab.href === "/dashboard" ? path === "/dashboard" : path.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={on ? "page" : undefined}
              className={`press whitespace-nowrap rounded-full px-4 py-2 text-sm font-extrabold ${on ? "bg-ink text-white" : "text-muted hover:bg-paper hover:text-ink"}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
