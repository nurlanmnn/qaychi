"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  home: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5",
  me: "M7 3v3M17 3v3M4 8.5h16M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5Z",
  dash: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
};

/** Floating tab bar for phones, shown to signed-in people. */
export function MobileTabs({ labels }: { labels: { home: string; me: string; dash: string } }) {
  const path = usePathname();
  const tabs = [
    { href: "/", key: "home" as const, on: path === "/" },
    { href: "/me", key: "me" as const, on: path.startsWith("/me") },
    { href: "/dashboard", key: "dash" as const, on: path.startsWith("/dashboard") },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
      <div className="mx-auto grid max-w-xs grid-cols-3 gap-1 rounded-full border border-white/70 bg-white/80 p-1.5 shadow-[0_16px_40px_-16px_rgb(60_40_140/0.45)] backdrop-blur-xl backdrop-saturate-150">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.on ? "page" : undefined}
            className={`press flex flex-col items-center gap-0.5 rounded-full py-2 text-[11px] font-extrabold ${tab.on ? "bg-accent text-white" : "text-muted"}`}
          >
            <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONS[tab.key]} />
            </svg>
            {labels[tab.key]}
          </Link>
        ))}
      </div>
    </nav>
  );
}
