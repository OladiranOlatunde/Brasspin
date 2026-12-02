import type { ReactNode } from "react";
import { cn } from "@/components/cn";

type CardTitleProps = {
  children: ReactNode;
  as?: "h2" | "h3";
  className?: string;
};

export function CardTitle({ children, as: Heading = "h2", className }: CardTitleProps) {
  return <Heading className={cn("text-title-3 font-semibold text-ink", className)}>{children}</Heading>;
}
