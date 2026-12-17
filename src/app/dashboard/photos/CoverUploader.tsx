"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { removeCoverAction, uploadCoverAction } from "../photo-actions";
import { FULL_EDGE, THUMB_EDGE } from "@/lib/photos";
import { decode, shrink } from "./PhotoUploader";
import type { Dict } from "@/lib/i18n/az";

/** The owner's one cover photo for the shop: shown on the shop page and the search card, not among work photos. */
export function CoverUploader({ t, thumb }: { t: Dict; thumb: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const img = await decode(file);
      URL.revokeObjectURL(img.src);
      const [full, small] = await Promise.all([shrink(img, FULL_EDGE), shrink(img, THUMB_EDGE)]);
      const fd = new FormData();
      fd.set("full", full.blob, "full.jpg");
      fd.set("thumb", small.blob, "thumb.jpg");
      fd.set("width", String(full.w));
      fd.set("height", String(full.h));
      const res = await uploadCoverAction(fd);
      setMessage(res.ok ? { ok: true, text: t.cover.saved } : { ok: false, text: res.error === "forbidden" ? t.errors.forbidden : t.photos[res.error === "tooMany" ? "failed" : res.error] });
    } catch {
      setMessage({ ok: false, text: t.photos.badFile });
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      await removeCoverAction();
    } catch {
      setMessage({ ok: false, text: t.common.error });
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <section>
      <h2 className="section-title mb-2">{t.cover.title}</h2>
      <p className="mb-4 max-w-prose leading-relaxed text-muted">{t.cover.intro}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="aspect-[16/10] w-56 overflow-hidden rounded-2xl bg-wash">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- already sized thumbnail from our storage
            <img src={thumb} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center p-4 text-center text-sm text-muted">{t.cover.empty}</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input ref={input} id={`${id}-file`} type="file" accept="image/*" className="peer sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
          <label
            htmlFor={`${id}-file`}
            className={`btn btn-sm cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent ${busy ? "pointer-events-none opacity-60" : ""}`}
          >
            {busy ? t.cover.uploading : thumb ? t.cover.change : t.cover.add}
          </label>
          {thumb && (
            <button type="button" onClick={remove} disabled={busy} className="btn-ghost btn-sm">
              {t.cover.remove}
            </button>
          )}
        </div>
      </div>
      <div aria-live="polite" className="mt-3">
        {message && <p className={`unveil note ${message.ok ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>{message.text}</p>}
      </div>
    </section>
  );
}
