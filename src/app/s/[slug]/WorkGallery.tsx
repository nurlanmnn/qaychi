"use client";

import { useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/i18n/format";
import type { Dict } from "@/lib/i18n/az";

type Photo = { id: number; barberId: number | null; src: string; thumb: string; width: number; height: number };

const FIRST = 9;

/** Work photos on a shop page: filter by barber, tap to see one large. */
export function WorkGallery({ t, shopName, photos, barbers }: { t: Dict; shopName: string; photos: Photo[]; barbers: { id: number; name: string }[] }) {
  const [who, setWho] = useState<number | "all">("all");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const withPhotos = barbers.filter((b) => photos.some((p) => p.barberId === b.id));
  const shown = who === "all" ? photos : photos.filter((p) => p.barberId === who);
  const visible = all ? shown : shown.slice(0, FIRST);
  const nameOf = (p: Photo) => barbers.find((b) => b.id === p.barberId)?.name;
  const altOf = (p: Photo) => {
    const n = nameOf(p);
    return n ? fmt(t.shop.workBy, { name: n }) : shopName;
  };

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + shown.length) % shown.length));
  const current = open !== null ? shown[open] : null;

  return (
    <section id="work">
      <h2 className="section-title mb-4">{t.shop.work}</h2>
      {withPhotos.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t.shop.barbers}>
          {[{ id: "all" as const, name: t.shop.all }, ...withPhotos].map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={who === b.id}
              onClick={() => { setWho(b.id); setAll(false); }}
              className={`chip ${who === b.id ? "chip-on" : ""}`}
            >
              {b.name}
            </button>
          ))}
        </div>
      )}
      <ul className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {visible.map((p, i) => (
          <li key={p.id}>
            <button type="button" onClick={() => setOpen(i)} className="press block aspect-square w-full overflow-hidden rounded-xl bg-wash sm:rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails are already sized for this grid */}
              <img src={p.thumb} alt={altOf(p)} loading="lazy" className="size-full object-cover transition-transform duration-700 ease-silk hover:scale-[1.03]" />
            </button>
          </li>
        ))}
      </ul>
      {!all && shown.length > FIRST && (
        <button type="button" onClick={() => setAll(true)} className="btn-ghost btn-sm mt-5">
          {fmt(t.shop.showAll, { n: shown.length })}
        </button>
      )}

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-ink/90 backdrop:backdrop-blur-sm"
      >
        {current && (
          <figure className="flex h-dvh w-screen flex-col items-center justify-center gap-4 p-4 sm:p-10" onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- full-size photo from our storage */}
            <img
              key={current.id}
              src={current.src}
              alt={altOf(current)}
              width={current.width}
              height={current.height}
              className="unveil max-h-[calc(100dvh-9rem)] w-auto max-w-full rounded-2xl object-contain"
            />
            <figcaption className="flex items-center gap-3 text-white">
              {shown.length > 1 && (
                <button type="button" onClick={() => step(-1)} aria-label={t.shop.prev} className="press flex size-11 items-center justify-center rounded-full border border-white/30 hover:border-white">
                  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
                </button>
              )}
              <span className="min-w-32 text-center text-[15px]">
                {nameOf(current) ?? shopName}
                <span className="ml-2 text-white/60 tabular-nums">{open! + 1}/{shown.length}</span>
              </span>
              {shown.length > 1 && (
                <button type="button" onClick={() => step(1)} aria-label={t.shop.next} className="press flex size-11 items-center justify-center rounded-full border border-white/30 hover:border-white">
                  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
                </button>
              )}
              <button type="button" onClick={() => setOpen(null)} aria-label={t.shop.close} className="press ml-2 flex size-11 items-center justify-center rounded-full bg-white text-ink">
                <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </figcaption>
          </figure>
        )}
      </dialog>
    </section>
  );
}
