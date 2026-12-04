import { cn } from "@/components/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "md" | "sm";

type ButtonStyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  inactive?: boolean;
  className?: string;
};

const BASE =
  "relative inline-flex items-center justify-center gap-2 rounded-lg px-6 text-label whitespace-nowrap select-none";

const SIZES: Record<ButtonSize, string> = {
  md: "min-h-11",
  sm: "min-h-11 md:min-h-8",
};

const ACTIVE: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary shadow-key hover:bg-primary-hover",
  secondary: "border border-field-edge bg-surface text-ink hover:border-ink-muted",
  ghost: "bg-transparent text-ink hover:bg-sunken",
  destructive: "border border-disputed bg-surface text-disputed hover:bg-disputed-tint",
};

const INACTIVE: Record<ButtonVariant, string> = {
  primary: "cursor-not-allowed bg-sunken text-ink-disabled",
  secondary: "cursor-not-allowed border border-line bg-sunken text-ink-disabled",
  ghost: "cursor-not-allowed bg-transparent text-ink-disabled",
  destructive: "cursor-not-allowed border border-line bg-sunken text-ink-disabled",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  inactive = false,
  className,
}: ButtonStyleOptions = {}): string {
  return cn(
    BASE,
    SIZES[size],
    inactive ? INACTIVE[variant] : cn("press", ACTIVE[variant]),
    className,
  );
}
