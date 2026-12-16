"use client";

import { useState } from "react";
import { formatAzPhoneInput } from "@/lib/phone";

/** +994 prefix with the rest grouped as 50 123 45 67 while typing. */
export function PhoneField({
  id,
  name,
  defaultValue,
  value,
  onChange,
  placeholder = "50 123 45 67",
  required,
  autoComplete = "tel-national",
}: {
  id: string;
  name?: string;
  defaultValue?: string | null;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  const [own, setOwn] = useState(() => formatAzPhoneInput(defaultValue ?? ""));
  const shown = value ?? own;
  return (
    <div className="flex rounded-2xl border border-line bg-white transition-[border-color,box-shadow] duration-300 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
      <span className="flex items-center pl-4 pr-1 text-[15px] font-extrabold text-muted">+994</span>
      <input
        id={id}
        name={name}
        className="input border-0 pl-2 tabular-nums focus:ring-0 focus-visible:outline-none"
        type="tel"
        inputMode="numeric"
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={12}
        value={shown}
        onChange={(e) => {
          const v = formatAzPhoneInput(e.target.value);
          setOwn(v);
          onChange?.(v);
        }}
        required={required}
      />
    </div>
  );
}
