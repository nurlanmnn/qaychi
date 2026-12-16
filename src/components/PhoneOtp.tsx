"use client";

import { useState, useTransition } from "react";
import { sendCodeAction, verifyCodeAction } from "@/app/actions";
import { formatAzPhone } from "@/lib/phone";
import { fmt } from "@/lib/i18n/format";
import type { Dict } from "@/lib/i18n/az";

/** Two-step phone login: number -> SMS code. Calls onVerified once logged in. */
export function PhoneOtp({ t, onVerified, submitLabel }: { t: Dict; onVerified: () => void; submitLabel?: string }) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [raw, setRaw] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(undefined);
      const res = await sendCodeAction(raw);
      if (!res.ok) return setError(t.auth[res.error]);
      setPhone(res.phone);
      setDevCode(res.devCode);
      setCode("");
      setStep("code");
    });

  const verify = () =>
    start(async () => {
      setError(undefined);
      const res = await verifyCodeAction(phone, code);
      if (!res.ok) return setError(t.auth.invalidCode);
      onVerified();
    });

  if (step === "phone") {
    return (
      <form onSubmit={(e) => (e.preventDefault(), send())} className="space-y-3">
        <label className="label" htmlFor="phone">{t.auth.phoneLabel}</label>
        <div className="flex rounded-2xl border border-line bg-white transition-[border-color,box-shadow] duration-300 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
          <span className="flex items-center pl-4 pr-1 text-[15px] font-extrabold text-muted">+994</span>
          <input
            id="phone"
            className="input border-0 pl-2 focus:ring-0"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder={t.auth.phonePlaceholder}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            required
          />
        </div>
        {error && <p className="rounded-2xl bg-bad/10 px-4 py-2.5 text-sm font-bold text-bad">{error}</p>}
        <button className="btn w-full" disabled={pending || !raw}>{t.auth.sendCode}</button>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => (e.preventDefault(), verify())} className="rise space-y-3">
      <p className="text-sm font-semibold text-muted">{fmt(t.auth.codeSent, { phone: formatAzPhone(phone) })}</p>
      {devCode && <p className="rounded-2xl bg-[#fff0d9] px-4 py-2.5 text-sm font-bold text-warn">{fmt(t.auth.devCode, { code: devCode })}</p>}
      <label className="label" htmlFor="code">{t.auth.codeLabel}</label>
      <input
        id="code"
        className="input text-center text-2xl font-black tracking-[0.6em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        autoFocus
        required
      />
      {error && <p className="rounded-2xl bg-bad/10 px-4 py-2.5 text-sm font-bold text-bad">{error}</p>}
      <button className="btn w-full" disabled={pending || code.length !== 4}>{submitLabel ?? t.auth.verify}</button>
      <div className="flex justify-between text-sm font-bold text-muted">
        <button type="button" className="press rounded-full px-2 py-1 hover:text-accent" onClick={() => setStep("phone")}>{t.auth.changePhone}</button>
        <button type="button" className="press rounded-full px-2 py-1 hover:text-accent" onClick={send} disabled={pending}>{t.auth.resend}</button>
      </div>
    </form>
  );
}
