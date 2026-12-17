"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Dict } from "@/lib/i18n/az";
import { CitySelect, type CityOption } from "./CitySelect";

const urlFor = (city: string, q: string) => {
  const p = new URLSearchParams();
  if (city) p.set("city", city);
  if (q.trim()) p.set("q", q.trim());
  return p.size ? `/?${p}` : "/";
};

/**
 * Home page search. The results (children, rendered on the server) follow the
 * city and the typed name. The search lives in the URL, so links and "back" keep it.
 */
export function ShopSearch({ t, city, q, options, children }: { t: Dict; city: string; q: string; options: CityOption[]; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const results = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [text, setText] = useState(q);
  const [place, setPlace] = useState(city);
  const [resets, setResets] = useState(0); // remounts the city picker with the new value

  // `url` is what the server has shown; `asked` is what we last requested.
  const url = urlFor(city, q);
  const [seen, setSeen] = useState(url);
  const [asked, setAsked] = useState(url);
  if (url !== seen && !pending) {
    setSeen(url);
    // The address changed without us, e.g. a click on the logo: follow it.
    if (url !== asked) {
      setAsked(url);
      setText(q);
      setPlace(city);
      setResets(resets + 1);
    }
  }

  const search = (nextCity: string, nextText: string, wait = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = urlFor(nextCity, nextText);
      setAsked(next);
      start(() => router.replace(next, { scroll: false }));
    }, wait);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  // On small screens the results start below the fold: bring the form up so they show.
  const settled = !pending && url === asked ? url : null;
  const shown = useRef(url);
  useEffect(() => {
    if (!settled || settled === shown.current) return;
    shown.current = settled;
    const height = window.visualViewport?.height ?? window.innerHeight;
    if (settled === "/" || !results.current || results.current.getBoundingClientRect().top < height * 0.75) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    form.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  }, [settled]);

  return (
    <>
      <form
        ref={form}
        role="search"
        action="/"
        onSubmit={(e) => {
          e.preventDefault();
          search(place, text);
        }}
        className="relative mx-3 -mt-11 grid scroll-mt-24 rounded-[20px] bg-card p-1.5 shadow-[0_14px_36px_rgb(31_59_47/0.16)] sm:mx-8 sm:grid-cols-[1fr_17rem] sm:-mt-12 lg:mx-12"
      >
        <label className="flex min-w-0 flex-col rounded-2xl px-4 py-2.5 transition-colors duration-300 focus-within:bg-paper">
          <span className="text-[13px] font-semibold text-muted">{t.home.what}</span>
          <span className="relative flex items-center">
            <input
              name="q"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={60}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                search(place, e.target.value, 200);
              }}
              placeholder={t.home.searchPlaceholder}
              className="min-h-8 w-full min-w-0 bg-transparent pr-8 text-base font-semibold outline-none placeholder:font-semibold placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
            />
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute right-0 text-accent">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M15.5 15.5 21 21" />
            </svg>
          </span>
        </label>
        <div className="flex min-w-0 flex-col rounded-2xl px-4 py-2.5 transition-colors duration-300 focus-within:bg-paper max-sm:border-t sm:border-l border-line max-sm:rounded-t-none sm:rounded-l-none">
          <span aria-hidden className="text-[13px] font-semibold text-muted">{t.common.city}</span>
          <CitySelect
            key={resets}
            id="city"
            name="city"
            defaultValue={place}
            onChange={(v) => {
              setPlace(v);
              search(v, text);
            }}
            label={t.common.city}
            searchLabel={t.common.citySearch}
            emptyText={t.common.cityNone}
            options={options}
            className="min-h-8 font-semibold"
          />
        </div>
      </form>

      <section ref={results} aria-busy={pending} className={`mt-12 transition-opacity duration-300 ease-silk sm:mt-16 ${pending ? "opacity-50" : ""}`}>
        {children}
      </section>
    </>
  );
}
