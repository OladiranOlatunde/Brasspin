import type { ReactNode } from "react";

export type IconSize = 16 | 20 | 24 | 40;

export type IconProps = {
  size?: IconSize;
  className?: string;
};

type IconBaseProps = IconProps & { children: ReactNode };

export function Icon({ size = 16, className, children }: IconBaseProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}
