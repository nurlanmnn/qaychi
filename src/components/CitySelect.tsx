"use client";

import { useEffect, useId, useRef, useState } from "react";

export type CityOption = { value: string; label: string; /** Names in every language, so any spelling finds it. */ search: string };

const FOLD: Record<string, string> = { ə: "e", ı: "i", ö: "o", ü: "u", ş: "s", ç: "c", ğ: "g", ё: "е" };

/** "Şəki" and "seki" compare equal, for people typing without Azerbaijani letters. */
function fold(s: string) {
  return s.replace(/[İI]/g, "i").toLowerCase().replace(/[əıöüşçğё]/g, (c) => FOLD[c]);
}

/** City picker: a button that opens a searchable list. Submits its value under `name`. */
export function CitySelect({
  id,
  name,
  options,
  defaultValue,
  label,
  searchLabel,
  emptyText,
  className,
}: {
  id: string;
  name: string;
  options: CityOption[];
  defaultValue: string;
  label: string;
  searchLabel: string;
  emptyText: string;
  className: string;
}) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const needle = fold(query.trim());
  const shown = needle ? options.filter((o) => fold(o.search).split(" ").some((_, i, w) => w.slice(i).join(" ").startsWith(needle))) : options;
  const current = options.find((o) => o.value === value) ?? options[0];

  const show = () => {
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const choose = (o: CityOption | undefined) => {
    if (!o) return;
    setValue(o.value);
    close();
  };

  useEffect(() => {
    if (!open) return;
    // On touch screens leave the search unfocused, so the keyboard doesn't cover the list.
    (matchMedia("(pointer: fine)").matches ? input.current : list.current)?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  useEffect(() => {
    const ul = list.current;
    const li = ul?.children[active] as HTMLElement | undefined;
    if (!open || !ul || !li) return;
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) setActive((a) => Math.min(shown.length - 1, Math.max(0, a + step)));
    else if (e.key === "Enter") choose(shown[active]);
    else if (e.key === "Escape") close();
    else {
      if (e.key === "Tab") setOpen(false);
      return;
    }
    e.preventDefault();
  };

  const activeId = shown[active] ? `${listId}-${shown[active].value}` : undefined;

  return (
    <div ref={root} className="relative" onKeyDown={open ? onKeyDown : undefined}>
      <input type="hidden" name={name} value={value} />
      <button
        ref={button}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (open || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
          e.preventDefault();
          show();
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-3 text-left text-base ${className}`}
      >
        <span className="truncate">{current.label}</span>
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 transition-transform duration-400 ease-silk motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>
          <path d="M5 9l7 7 7-7" />
        </svg>
      </button>

      {open && (
        <div className="unfold absolute left-0 top-full z-20 mt-3 w-full min-w-72 sm:mt-4 overflow-hidden rounded-3xl border border-edge bg-white text-left shadow-[0_24px_48px_-24px_rgb(67_11_34/0.35)]">
          <div className="flex items-center gap-3 border-b border-line px-5 text-muted">
            <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="shrink-0">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M15.5 15.5 21 21" />
            </svg>
            <input
              ref={input}
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              aria-label={searchLabel}
              placeholder={searchLabel}
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              className="min-h-13 w-full min-w-0 bg-transparent text-base text-ink outline-none placeholder:text-muted"
            />
          </div>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label}
            aria-activedescendant={activeId}
            tabIndex={-1}
            className="relative max-h-72 overflow-y-auto overscroll-contain p-2 outline-none [scrollbar-color:var(--color-edge)_transparent] [scrollbar-width:thin]"
          >
            {shown.map((o, i) => {
              const on = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${o.value}`}
                  role="option"
                  aria-selected={on}
                  onPointerMove={() => i !== active && setActive(i)}
                  onClick={() => choose(o)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 text-base ${i === active ? "bg-accent-soft" : ""} ${on ? "font-medium text-accent" : ""}`}
                >
                  {o.label}
                  {on && (
                    <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  )}
                </li>
              );
            })}
          </ul>
          {shown.length === 0 && <p role="status" className="px-5 pb-5 pt-2 text-[15px] text-muted">{emptyText}</p>}
        </div>
      )}
    </div>
  );
}
