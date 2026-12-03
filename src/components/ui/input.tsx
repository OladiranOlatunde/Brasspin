import type { ComponentProps } from "react";
import { Skeleton } from "./skeleton";
import { inputStyles } from "./field-styles";

type InputProps = ComponentProps<"input"> & {
  invalid?: boolean;
  loading?: boolean;
};

export function Input({ invalid = false, loading = false, className, ...rest }: InputProps) {
  if (loading) return <Skeleton className="min-h-11 w-full" />;
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={inputStyles({ invalid, className })}
    />
  );
}
