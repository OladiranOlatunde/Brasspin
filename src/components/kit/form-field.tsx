import { useId, type ReactNode } from "react";
import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { cn } from "@/components/cn";
import { describedBy, fieldIds, shouldShowCounter } from "./form-field-logic";

export type FieldControlProps = {
  id: string;
  invalid: boolean;
  disabled: boolean;
  loading: boolean;
  "aria-describedby": string | undefined;
};

type FormFieldProps = {
  label: string;
  helper?: string;
  error?: string;
  counter?: { current: number; max: number };
  disabled?: boolean;
  loading?: boolean;
  id?: string;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
};

// Label above, helper under the label, error replaces the helper (FES-001 DR-40, DR-41).
export function FormField({
  label,
  helper,
  error,
  counter,
  disabled = false,
  loading = false,
  id,
  className,
  children,
}: FormFieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  const ids = fieldIds(fieldId);
  const hasError = error !== undefined && error !== "";
  const hasHelper = helper !== undefined && helper !== "";
  const showCounter = counter !== undefined && shouldShowCounter(counter.current, counter.max);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={fieldId} className="text-label text-ink">
        {label}
      </label>
      <div aria-live="polite">
        {hasError ? (
          <p id={ids.error} className="flex items-start gap-1 text-caption text-disputed">
            <span className="mt-px shrink-0">
              <AlertTriangleIcon size={16} />
            </span>
            {error}
          </p>
        ) : null}
        {!hasError && hasHelper ? (
          <p id={ids.helper} className="text-caption text-ink-muted">
            {helper}
          </p>
        ) : null}
      </div>
      {children({
        id: fieldId,
        invalid: hasError,
        disabled,
        loading,
        "aria-describedby": describedBy(fieldId, hasHelper, hasError),
      })}
      {showCounter ? (
        <p className="num self-end text-caption text-ink-muted">
          {counter.current} / {counter.max}
        </p>
      ) : null}
    </div>
  );
}
