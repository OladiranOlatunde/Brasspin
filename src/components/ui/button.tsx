import type { ButtonHTMLAttributes, ReactNode } from "react";
import { SpinnerIcon } from "@/components/icons/spinner-icon";
import { cn } from "@/components/cn";
import { buttonStyles, type ButtonSize, type ButtonVariant } from "./button-styles";

type LoadingProps =
  | { loading?: false; loadingLabel?: ReactNode }
  | { loading: true; loadingLabel: ReactNode };

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> &
  LoadingProps & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    type?: "button" | "submit" | "reset";
  };

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  loadingLabel,
  disabled = false,
  className,
  children,
  ...rest
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <button
      {...rest}
      type={type}
      disabled={inactive}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, inactive, className })}
    >
      {loading ? <SpinnerIcon className="absolute left-2" /> : null}
      <span className="inline-grid justify-items-center">
        <span className={cn("col-start-1 row-start-1", loading && "invisible")}>{children}</span>
        {loadingLabel ? (
          <span className={cn("col-start-1 row-start-1", !loading && "invisible")}>
            {loadingLabel}
          </span>
        ) : null}
      </span>
    </button>
  );
}
