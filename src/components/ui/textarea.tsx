import type { ComponentProps } from "react";
import { Skeleton } from "./skeleton";
import { textareaStyles } from "./field-styles";

type TextareaProps = ComponentProps<"textarea"> & {
  invalid?: boolean;
  loading?: boolean;
};

export function Textarea({ invalid = false, loading = false, className, ...rest }: TextareaProps) {
  if (loading) return <Skeleton className="min-h-24 w-full" />;
  return (
    <textarea
      {...rest}
      aria-invalid={invalid || undefined}
      className={textareaStyles({ invalid, className })}
    />
  );
}
