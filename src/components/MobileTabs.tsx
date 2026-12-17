"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  home: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5",
  me: "M7 3v3M17 3v3M4 8.5h16M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5Z",
  dash: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
};

/** Tab bar for phones, shown to signed-in people. */
export function MobileTabs({ labels }: { labels: { home: string; me: string; dash: string } }) {
  const path = usePathname();
  const tabs = [
    { href: "/", key: "home" as const, on: path === "/" },
    { href: "/me", key: "me" as const, on: path.startsWith("/me") },
    { href: "/dashboard", key: "dash" as const, on: path.startsWith("/dashboard") },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] sm:hidden">
      <div className="grid grid-cols-3">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.on ? "page" : undefined}
            className={`press flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${tab.on ? "font-semibold text-accent" : "text-muted"}`}
          >
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONS[tab.key]} />
            </svg>
            {labels[tab.key]}
          </Link>
        ))}
      </div>
    </nav>
  );
}
