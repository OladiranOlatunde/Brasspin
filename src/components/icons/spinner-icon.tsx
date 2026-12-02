import { cn } from "@/components/cn";
import { Icon, type IconProps } from "./icon";

export function SpinnerIcon({ className, ...props }: IconProps) {
  return (
    <Icon {...props} className={cn("animate-spin", className)}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </Icon>
  );
}
