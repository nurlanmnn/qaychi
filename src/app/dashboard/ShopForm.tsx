"use client";

import { useActionState, useState } from "react";
import type { Dict } from "@/lib/i18n/az";
import type { Locale } from "@/lib/i18n/config";
import type { ShopFormState } from "./actions";
import { regionsSorted } from "@/lib/regions";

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
  submitLabel,
  saved,
}: {
  t: Dict;
  locale: Locale;
  action: (s: ShopFormState, fd: FormData) => Promise<ShopFormState>;
  initial?: Partial<Values>;
  withDeposit?: boolean;
  submitLabel: string;
  saved?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [mode, setMode] = useState(initial?.depositMode ?? "off");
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
          <input id="phone" name="phone" className="input" inputMode="tel" placeholder="+994 50 123 45 67" defaultValue={initial?.phone} />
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

      {withDeposit && (
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 font-semibold">{t.dash.depositTitle}</legend>
          <p className="mb-3 text-sm text-muted">{t.dash.depositText}</p>
          <div className="space-y-2">
            {(["off", "fixed", "percent", "full"] as const).map((m) => (
              <label key={m} className="flex items-center gap-2 text-sm">
                <input type="radio" name="depositMode" value={m} checked={mode === m} onChange={() => setMode(m)} className="accent-accent" />
                {t.dash.depositModes[m]}
              </label>
            ))}
          </div>
          {(mode === "fixed" || mode === "percent") && (
            <div className="mt-3 max-w-48">
              <label className="label" htmlFor="depositValue">{t.dash.depositValue}</label>
              <input id="depositValue" name="depositValue" className="input" inputMode="decimal" defaultValue={initial?.depositValue} required />
              <p className="mt-1 text-xs text-muted">{t.dash.depositHint}</p>
            </div>
          )}
        </fieldset>
      )}

      {errorText && <p className="text-sm text-bad">{errorText}</p>}
      {saved && !state && <p className="text-sm text-ok">{t.common.saved}</p>}
      <button className="btn" disabled={pending}>{submitLabel}</button>
    </form>
  );
}
