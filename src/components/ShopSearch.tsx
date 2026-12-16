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
        className="mx-auto mt-9 flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:gap-0 sm:rounded-full sm:border sm:border-edge sm:p-1.5 sm:transition-colors sm:duration-300 sm:focus-within:border-accent"
      >
        <div className="sm:w-60 sm:shrink-0">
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
            className="min-h-12 rounded-full border border-edge px-5 sm:border-transparent"
          />
        </div>
        <span aria-hidden className="h-5 w-px shrink-0 bg-edge max-sm:hidden" />
        <label className="relative flex min-w-0 items-center sm:flex-1">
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
            aria-label={t.home.searchPlaceholder}
            className="min-h-12 w-full min-w-0 rounded-full border border-edge pl-5 pr-13 text-base outline-none placeholder:text-muted max-sm:focus:border-accent sm:border-0 [&::-webkit-search-cancel-button]:hidden"
          />
          <svg aria-hidden width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="pointer-events-none absolute right-5 text-accent">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5 21 21" />
          </svg>
        </label>
      </form>

      <section ref={results} aria-busy={pending} className={`mt-14 transition-opacity duration-300 ease-silk sm:mt-20 ${pending ? "opacity-50" : ""}`}>
        {children}
      </section>
    </>
  );
}
