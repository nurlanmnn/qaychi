"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadPhotoAction } from "../photo-actions";
import { FULL_EDGE, THUMB_EDGE } from "@/lib/photos";
import { fmt } from "@/lib/i18n/format";
import type { Dict } from "@/lib/i18n/az";

type Choice = { id: number | null; name: string };

/** Decode with an <img> so the browser applies EXIF rotation and reads whatever it can show (HEIC on iPhone). */
export function decode(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("decode"));
    img.src = url;
  });
}

export function shrink(img: HTMLImageElement, edge: number) {
  const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff"; // transparent PNGs get a white ground, not black
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, w, h);
  return new Promise<{ blob: Blob; w: number; h: number }>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve({ blob: b, w, h }) : reject(new Error("encode"))), "image/jpeg", 0.85),
  );
}

export function PhotoUploader({ t, choices, max }: { t: Dict; choices: Choice[] | null; max: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [whose, setWhose] = useState<string>(choices?.[0]?.id?.toString() ?? "");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function upload(files: File[]) {
    if (files.length === 0) return;
    setMessage(null);
    setProgress({ done: 0, total: files.length });
    let error: string | null = null;
    for (let i = 0; i < files.length; i++) {
      setProgress({ done: i + 1, total: files.length });
      try {
        const img = await decode(files[i]);
        URL.revokeObjectURL(img.src);
        const [full, thumb] = await Promise.all([shrink(img, FULL_EDGE), shrink(img, THUMB_EDGE)]);
        const fd = new FormData();
        fd.set("full", full.blob, "full.jpg");
        fd.set("thumb", thumb.blob, "thumb.jpg");
        fd.set("width", String(full.w));
        fd.set("height", String(full.h));
        if (choices) fd.set("barberId", whose);
        const res = await uploadPhotoAction(fd);
        if (!res.ok) {
          error = res.error === "tooMany" ? fmt(t.photos.tooMany, { max }) : res.error === "forbidden" ? t.errors.forbidden : t.photos[res.error];
          if (res.error !== "badFile") break; // the rest would fail the same way
        }
      } catch {
        error = error ?? t.photos.badFile;
      }
    }
    setProgress(null);
    setMessage(error ? { ok: false, text: error } : { ok: true, text: t.photos.added });
    if (input.current) input.current.value = "";
    router.refresh();
  }

  const busy = progress !== null;
  return (
    <div className="panel space-y-5 p-6">
      {choices && (
        <div>
          <label className="label" htmlFor={`${id}-whose`}>{t.photos.whose}</label>
          <select id={`${id}-whose`} className="input" value={whose} onChange={(e) => setWhose(e.target.value)} disabled={busy}>
            {choices.map((c) => (
              <option key={c.id ?? "shop"} value={c.id ?? ""}>{c.name}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <input
          ref={input}
          id={`${id}-files`}
          type="file"
          accept="image/*"
          multiple
          className="peer sr-only"
          disabled={busy}
          onChange={(e) => upload(Array.from(e.target.files ?? []))}
        />
        <label
          htmlFor={`${id}-files`}
          className={`btn w-full cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {t.photos.add}
        </label>
        <p className="mt-3 text-sm leading-relaxed text-muted">{fmt(t.photos.hint, { max })}</p>
      </div>
      <div aria-live="polite">
        {progress && <p className="unveil note bg-wash text-muted">{fmt(t.photos.uploading, progress)}</p>}
        {message && <p className={`unveil note ${message.ok ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>{message.text}</p>}
      </div>
    </div>
  );
}
