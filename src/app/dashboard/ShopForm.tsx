"use client";

import { useActionState, useState } from "react";
import type { Dict } from "@/lib/i18n/az";
import type { Locale } from "@/lib/i18n/config";
import type { ShopFormState } from "./actions";
import { regionsSorted } from "@/lib/regions";
import { PhoneField } from "@/components/PhoneField";

type Values = {
  name: string;
  city: string;
  address: string;
  phone: string;
  description: string;
  depositMode: "off" | "fixed" | "percent" | "full";
  depositValue: string;
};

/** Create form (no deposit fields) and settings form (with deposit rule). */
export function ShopForm({
  t,
  locale,
  action,
  initial,
  withDeposit,
  withTeam,
  submitLabel,
  saved,
}: {
  t: Dict;
  locale: Locale;
  action: (s: ShopFormState, fd: FormData) => Promise<ShopFormState>;
  initial?: Partial<Values>;
  withDeposit?: boolean;
  withTeam?: boolean;
  submitLabel: string;
  saved?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [mode, setMode] = useState(initial?.depositMode ?? "off");
  const [team, setTeam] = useState<"solo" | "team">("solo");
  const regions = regionsSorted(locale);
  const errorText =
    state?.error === "phone" ? t.auth.invalidPhone : state?.error === "required" ? t.errors.required : state?.error ? t.errors.badInput : null;

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="label" htmlFor="name">{t.dash.shopName}</label>
        <input id="name" name="name" className="input" defaultValue={initial?.name} required maxLength={80} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="city">{t.common.city}</label>
          <select id="city" name="city" className="input" defaultValue={initial?.city ?? "baku"} required>
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>{r[locale]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="phone">
            {t.dash.contactPhone} <span className="font-normal text-muted">({t.common.optional})</span>
          </label>
          <PhoneField id="phone" name="phone" defaultValue={initial?.phone} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="address">{t.dash.address}</label>
        <input id="address" name="address" className="input" defaultValue={initial?.address} maxLength={160} />
      </div>
      <div>
        <label className="label" htmlFor="description">
          {t.dash.description} <span className="font-normal text-muted">({t.common.optional})</span>
        </label>
        <textarea id="description" name="description" rows={3} className="input" defaultValue={initial?.description} maxLength={1000} />
      </div>

      {withTeam && (
        <fieldset className="rounded-3xl bg-paper p-5">
          <legend className="sr-only">{t.dash.soloTitle}</legend>
          <p aria-hidden className="mb-3 text-lg font-black">{t.dash.soloTitle}</p>
          <div className="grid grid-cols-2 gap-2">
            {(["solo", "team"] as const).map((m) => (
              <label
                key={m}
                className={`press flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${team === m ? "border-accent bg-white text-accent" : "border-transparent bg-white hover:border-line"}`}
              >
                <input type="radio" name="team" value={m} checked={team === m} onChange={() => setTeam(m)} className="h-4 w-4 accent-accent" />
                {m === "solo" ? t.dash.soloAlone : t.dash.soloTeam}
              </label>
            ))}
          </div>
          {team === "solo" && (
            <div className="rise mt-4">
              <label className="label" htmlFor="ownName">{t.dash.yourName}</label>
              <input id="ownName" name="ownName" className="input" required maxLength={60} autoComplete="name" />
              <p className="mt-1.5 text-xs font-semibold text-muted">{t.dash.soloHint}</p>
            </div>
          )}
        </fieldset>
      )}

      {withDeposit && (
        <fieldset className="rounded-3xl bg-paper p-5">
          <legend className="sr-only">{t.dash.depositTitle}</legend>
          <p aria-hidden className="text-lg font-black">{t.dash.depositTitle}</p>
          <p className="mb-4 mt-1 text-sm font-semibold text-muted">{t.dash.depositText}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["off", "fixed", "percent", "full"] as const).map((m) => (
              <label
                key={m}
                className={`press flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${mode === m ? "border-accent bg-white text-accent" : "border-transparent bg-white hover:border-line"}`}
              >
                <input type="radio" name="depositMode" value={m} checked={mode === m} onChange={() => setMode(m)} className="h-4 w-4 accent-accent" />
                {t.dash.depositModes[m]}
              </label>
            ))}
          </div>
          {(mode === "fixed" || mode === "percent") && (
            <div className="rise mt-4 max-w-56">
              <label className="label" htmlFor="depositValue">{t.dash.depositValue}</label>
              <input id="depositValue" name="depositValue" className="input" inputMode="decimal" defaultValue={initial?.depositValue} required />
              <p className="mt-1.5 text-xs font-semibold text-muted">{t.dash.depositHint}</p>
            </div>
          )}
        </fieldset>
      )}

      {errorText && <p className="rounded-2xl bg-bad/10 px-4 py-2.5 text-sm font-bold text-bad">{errorText}</p>}
      {saved && !state && <p className="rise rounded-2xl bg-[#dff5ec] px-4 py-2.5 text-sm font-bold text-ok">{t.common.saved}</p>}
      <button className="btn" disabled={pending}>{submitLabel}</button>
    </form>
  );
}
