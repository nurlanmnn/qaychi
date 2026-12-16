"use client";

import { useState, useTransition } from "react";
import { sendCodeAction, verifyCodeAction } from "@/app/actions";
import { formatAzPhone } from "@/lib/phone";
import { PhoneField } from "./PhoneField";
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
      <form onSubmit={(e) => (e.preventDefault(), send())} className="space-y-4">
        <label className="label" htmlFor="phone">{t.auth.phoneLabel}</label>
        <PhoneField id="phone" value={raw} onChange={setRaw} placeholder={t.auth.phonePlaceholder} required />
        {error && <p className="note bg-bad-soft text-bad">{error}</p>}
        <button className="btn w-full" disabled={pending || raw.replace(/\D/g, "").length !== 9}>{t.auth.sendCode}</button>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => (e.preventDefault(), verify())} className="unveil space-y-4">
      <p className="text-[15px] leading-relaxed text-muted">{fmt(t.auth.codeSent, { phone: formatAzPhone(phone) })}</p>
      {devCode && <p className="note bg-warn-soft text-warn">{fmt(t.auth.devCode, { code: devCode })}</p>}
      <label className="label" htmlFor="code">{t.auth.codeLabel}</label>
      <input
        id="code"
        className="input text-center font-display text-3xl tracking-[0.5em] [text-indent:0.5em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        autoFocus
        required
      />
      {error && <p className="note bg-bad-soft text-bad">{error}</p>}
      <button className="btn w-full" disabled={pending || code.length !== 4}>{submitLabel ?? t.auth.verify}</button>
      <div className="flex flex-wrap justify-between gap-x-4 text-sm">
        <button type="button" className="link min-h-10" onClick={() => setStep("phone")}>{t.auth.changePhone}</button>
        <button type="button" className="link min-h-10" onClick={send} disabled={pending}>{t.auth.resend}</button>
      </div>
    </form>
  );
}
