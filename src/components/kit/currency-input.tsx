"use client";

import { useState } from "react";
import { centsToInputText, parseMoneyInput } from "@/components/money/currency";
import { Skeleton } from "@/components/ui/skeleton";
import { inputStyles } from "@/components/ui/field-styles";

type CurrencyInputProps = {
  id: string;
  valueCents: number | null;
  onChange: (cents: number | null) => void;
  onBlur?: () => void;
  invalid?: boolean;
  disabled?: boolean;
  loading?: boolean;
  placeholder?: string;
  "aria-describedby"?: string;
};

function toText(cents: number | null): string {
  return cents === null ? "" : centsToInputText(cents);
}

// A dollar field that only ever emits integer cents or null (FES-001 DR-44). It never emits a float.
export function CurrencyInput({
  id,
  valueCents,
  onChange,
  onBlur,
  invalid = false,
  disabled = false,
  loading = false,
  placeholder,
  "aria-describedby": describedBy,
}: CurrencyInputProps) {
  const [text, setText] = useState(() => toText(valueCents));
  const [lastEmitted, setLastEmitted] = useState<number | null>(valueCents);

  // A value changed from outside (a restored draft): show it. Typing never takes this path.
  if (valueCents !== lastEmitted) {
    setLastEmitted(valueCents);
    setText(toText(valueCents));
  }

  if (loading) return <Skeleton className="min-h-11 w-full" />;

  return (
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-muted">
        $
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="next"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={inputStyles({ invalid, className: "num pl-8" })}
        onChange={(event) => {
          const raw = event.target.value;
          const parsed = parseMoneyInput(raw);
          setText(raw);
          setLastEmitted(parsed);
          onChange(parsed);
        }}
        onBlur={() => {
          const parsed = parseMoneyInput(text);
          if (parsed !== null) setText(centsToInputText(parsed));
          onBlur?.();
        }}
      />
    </div>
  );
}
