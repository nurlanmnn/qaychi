"use client";

import { useActionState, useState } from "react";
import type { Dict } from "@/lib/i18n/az";
import type { Locale } from "@/lib/i18n/config";
import type { ShopFormState } from "./actions";
import { cityOptions, regionName } from "@/lib/regions";
import { CitySelect } from "@/components/CitySelect";
import { PhoneField } from "@/components/PhoneField";
import { LocationPicker } from "@/components/map/LocationPicker";

type Values = {
  name: string;
  city: string;
  address: string;
  phone: string;
  description: string;
  depositMode: "off" | "fixed" | "percent" | "full";
  depositValue: string;
  homeVisits: boolean;
  homeVisitFee: string;
  homeVisitTravelMin: number;
  homeVisitArea: string;
  lat: number | null;
  lng: number | null;
};

const TRAVEL_OPTIONS = [15, 30, 45, 60, 90];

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
  const [home, setHome] = useState(initial?.homeVisits ?? false);
  const [city, setCity] = useState(initial?.city ?? "baku");
  const [address, setAddress] = useState(initial?.address ?? "");
  const place = `${regionName(city, locale)}${address.trim() ? `, ${address.trim()}` : ""}`;
  const errorText =
    state?.error === "phone" ? t.auth.invalidPhone : state?.error === "required" ? t.errors.required : state?.error === "location" ? t.errors.location : state?.error === "locationRequired" ? t.errors.locationRequired : state?.error ? t.errors.badInput : null;

  return (
    <form action={formAction} className="space-y-6">
      <div>
        <label className="label" htmlFor="name">{t.dash.shopName}</label>
        <input id="name" name="name" className="input" defaultValue={initial?.name} required maxLength={80} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="city">{t.common.city}</label>
          <CitySelect
            id="city"
            name="city"
            defaultValue={initial?.city ?? "baku"}
            onChange={setCity}
            label={t.common.city}
            searchLabel={t.common.citySearch}
            emptyText={t.common.cityNone}
            options={cityOptions(locale)}
            className="input"
          />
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
        <input id="address" name="address" className="input" defaultValue={initial?.address} onChange={(e) => setAddress(e.target.value)} required maxLength={160} />
      </div>
      <fieldset id="location" className="scroll-mt-28">
        <legend className="label">{t.dash.mapTitle}</legend>
        <p className="mb-4 max-w-prose text-sm leading-relaxed text-muted">{t.dash.mapHint}</p>
        <LocationPicker
          t={t}
          place={place}
          initial={initial?.lat != null && initial?.lng != null ? { lat: initial.lat, lng: initial.lng } : null}
          confirmedInitially={initial?.lat != null}
        />
      </fieldset>
      <div>
        <label className="label" htmlFor="description">
          {t.dash.description} <span className="font-normal text-muted">({t.common.optional})</span>
        </label>
        <textarea id="description" name="description" rows={3} className="input" defaultValue={initial?.description} maxLength={1000} />
      </div>

      {withTeam && (
        <fieldset className="border-t border-line pt-8">
          <legend className="sr-only">{t.dash.soloTitle}</legend>
          <p aria-hidden className="section-title mb-4">{t.dash.soloTitle}</p>
          <div className="grid grid-cols-2 gap-2">
            {(["solo", "team"] as const).map((m) => (
              <label
                key={m}
                className={`press flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-card px-4 py-3 text-[15px] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${team === m ? "border-accent text-accent" : "border-line hover:border-edge"}`}
              >
                <input type="radio" name="team" value={m} checked={team === m} onChange={() => setTeam(m)} className="h-4 w-4 accent-accent" />
                {m === "solo" ? t.dash.soloAlone : t.dash.soloTeam}
              </label>
            ))}
          </div>
          {team === "solo" && (
            <div className="unveil mt-6">
              <label className="label" htmlFor="ownName">{t.dash.yourName}</label>
              <input id="ownName" name="ownName" className="input" required maxLength={60} autoComplete="name" />
              <p className="mt-2 text-sm leading-relaxed text-muted">{t.dash.soloHint}</p>
            </div>
          )}
        </fieldset>
      )}

      {withDeposit && (
        <fieldset className="border-t border-line pt-8">
          <legend className="sr-only">{t.dash.depositTitle}</legend>
          <p aria-hidden className="section-title">{t.dash.depositTitle}</p>
          <p className="mb-5 mt-2 max-w-prose text-[15px] leading-relaxed text-muted">{t.dash.depositText}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["off", "fixed", "percent", "full"] as const).map((m) => (
              <label
                key={m}
                className={`press flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-card px-4 py-3 text-[15px] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${mode === m ? "border-accent text-accent" : "border-line hover:border-edge"}`}
              >
                <input type="radio" name="depositMode" value={m} checked={mode === m} onChange={() => setMode(m)} className="h-4 w-4 accent-accent" />
                {t.dash.depositModes[m]}
              </label>
            ))}
          </div>
          {(mode === "fixed" || mode === "percent") && (
            <div className="unveil mt-6">
              <label className="label" htmlFor="depositValue">{t.dash.depositValue}</label>
              <input id="depositValue" name="depositValue" className="input max-w-56" inputMode="decimal" defaultValue={initial?.depositValue} required />
              <p className="mt-2 text-sm leading-relaxed text-muted">{t.dash.depositHint}</p>
            </div>
          )}
        </fieldset>
      )}

      {withDeposit && (
        <fieldset className="border-t border-line pt-8">
          <legend className="sr-only">{t.dash.homeTitle}</legend>
          <p aria-hidden className="section-title">{t.dash.homeTitle}</p>
          <p className="mb-5 mt-2 max-w-prose text-[15px] leading-relaxed text-muted">{t.dash.homeText}</p>
          <label
            className={`press flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-card px-4 py-3 text-[15px] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent sm:max-w-sm ${home ? "border-accent text-accent" : "border-line hover:border-edge"}`}
          >
            <input type="checkbox" name="homeVisits" checked={home} onChange={(e) => setHome(e.target.checked)} className="h-4 w-4 accent-accent" />
            {t.dash.homeOn}
          </label>
          {home && (
            <div className="unveil mt-6 space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="homeVisitFee">{t.dash.homeFee}</label>
                  <input id="homeVisitFee" name="homeVisitFee" className="input" inputMode="decimal" defaultValue={initial?.homeVisitFee} required />
                </div>
                <div>
                  <label className="label" htmlFor="homeVisitTravelMin">{t.dash.homeTravel}</label>
                  <select id="homeVisitTravelMin" name="homeVisitTravelMin" className="input" defaultValue={initial?.homeVisitTravelMin ?? 30}>
                    {TRAVEL_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m} {t.common.minutes}</option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="-mt-3 max-w-prose text-sm leading-relaxed text-muted">{t.dash.homeTravelHint}</p>
              <div>
                <label className="label" htmlFor="homeVisitArea">
                  {t.dash.homeArea} <span className="font-normal text-muted">({t.common.optional})</span>
                </label>
                <input id="homeVisitArea" name="homeVisitArea" className="input" defaultValue={initial?.homeVisitArea} maxLength={160} placeholder={t.dash.homeAreaPlaceholder} />
              </div>
            </div>
          )}
        </fieldset>
      )}

      {errorText && <p className="note bg-bad-soft text-bad">{errorText}</p>}
      {saved && !state && <p className="unveil note bg-ok-soft text-ok">{t.common.saved}</p>}
      <button className="btn" disabled={pending}>{submitLabel}</button>
    </form>
  );
}
