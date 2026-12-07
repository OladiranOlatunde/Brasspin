import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { cn } from "@/components/cn";

export type ChoiceOption<T extends string> = {
  value: T;
  title: string;
  description: string;
};

type ChoiceCardsProps<T extends string> = {
  name: string;
  legend: string;
  helper?: string;
  error?: string;
  options: readonly ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  onBlur?: () => void;
  firstInputId: string;
  disabled?: boolean;
};

// Large radio cards (FES-001 section 14.2 and 15.3). Native radios, so keyboard and screen readers work unchanged.
export function ChoiceCards<T extends string>({
  name,
  legend,
  helper,
  error,
  options,
  value,
  onChange,
  onBlur,
  firstInputId,
  disabled = false,
}: ChoiceCardsProps<T>) {
  const messageId = `${firstInputId}-message`;
  const hasMessage = Boolean(error) || Boolean(helper);
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={hasMessage ? messageId : undefined}>
      <legend className="text-label text-ink">{legend}</legend>
      <div id={messageId} aria-live="polite">
        {error ? (
          <p className="flex items-start gap-1 text-caption text-disputed">
            <span className="mt-px shrink-0">
              <AlertTriangleIcon size={16} />
            </span>
            {error}
          </p>
        ) : helper ? (
          <p className="text-caption text-ink-muted">{helper}</p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        {options.map((option, index) => (
          <label
            key={option.value}
            className={cn(
              "press flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border bg-surface px-3 py-2",
              "text-ink has-checked:border-brand has-checked:ring-2 has-checked:ring-brand has-checked:bg-brand-tint has-checked:text-brand-ink",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
              error ? "border-disputed" : "border-field-edge",
              disabled && "cursor-not-allowed bg-sunken text-ink-disabled",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              id={index === 0 ? firstInputId : undefined}
              checked={value === option.value}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              onBlur={onBlur}
              className="sr-only"
            />
            <span className="text-label">{option.title}</span>
            <span className="text-caption">{option.description}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
