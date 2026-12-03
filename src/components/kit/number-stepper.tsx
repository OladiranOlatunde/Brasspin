"use client";

import { MinusIcon } from "@/components/icons/minus-icon";
import { PlusIcon } from "@/components/icons/plus-icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inputStyles } from "@/components/ui/field-styles";

type NumberStepperProps = {
  id: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  onBlur?: () => void;
  decreaseLabel: string;
  increaseLabel: string;
  invalid?: boolean;
  disabled?: boolean;
  loading?: boolean;
  "aria-describedby"?: string;
};

// A whole-number field with plus and minus buttons. A blank field reads as 0, which fails validation.
export function NumberStepper({
  id,
  value,
  min,
  max,
  onChange,
  onBlur,
  decreaseLabel,
  increaseLabel,
  invalid = false,
  disabled = false,
  loading = false,
  "aria-describedby": describedBy,
}: NumberStepperProps) {
  if (loading) return <Skeleton className="min-h-11 w-full" />;
  const safe = Number.isInteger(value) ? value : min;
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="secondary"
        aria-label={decreaseLabel}
        disabled={disabled || safe <= min}
        onClick={() => onChange(Math.max(min, safe - 1))}
        className="px-3"
      >
        <MinusIcon size={20} />
      </Button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={Number.isInteger(value) ? String(value) : ""}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={inputStyles({ invalid, className: "num w-20 text-center" })}
        onChange={(event) => {
          const parsed = Number.parseInt(event.target.value, 10);
          onChange(Number.isNaN(parsed) ? 0 : parsed);
        }}
        onBlur={onBlur}
      />
      <Button
        variant="secondary"
        aria-label={increaseLabel}
        disabled={disabled || safe >= max}
        onClick={() => onChange(Math.min(max, safe + 1))}
        className="px-3"
      >
        <PlusIcon size={20} />
      </Button>
    </div>
  );
}
