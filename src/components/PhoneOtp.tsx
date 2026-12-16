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
        <div className="flex">
          <span className="flex items-center rounded-l-lg border border-r-0 border-line bg-paper px-3 text-sm text-muted">+994</span>
          <input
            id="phone"
            className="input rounded-l-none"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder={t.auth.phonePlaceholder}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            required
          />
        </div>
        {error && <p className="text-sm text-bad">{error}</p>}
        <button className="btn w-full" disabled={pending || !raw}>{t.auth.sendCode}</button>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => (e.preventDefault(), verify())} className="space-y-3">
      <p className="text-sm text-muted">{fmt(t.auth.codeSent, { phone: formatAzPhone(phone) })}</p>
      {devCode && <p className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">{fmt(t.auth.devCode, { code: devCode })}</p>}
      <label className="label" htmlFor="code">{t.auth.codeLabel}</label>
      <input
        id="code"
        className="input text-center text-lg tracking-[0.5em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        autoFocus
        required
      />
      {error && <p className="text-sm text-bad">{error}</p>}
      <button className="btn w-full" disabled={pending || code.length !== 4}>{submitLabel ?? t.auth.verify}</button>
      <div className="flex justify-between text-xs text-muted">
        <button type="button" className="hover:text-ink" onClick={() => setStep("phone")}>{t.auth.changePhone}</button>
        <button type="button" className="hover:text-ink" onClick={send} disabled={pending}>{t.auth.resend}</button>
      </div>
    </form>
  );
}
