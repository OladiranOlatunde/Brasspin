import Link from "next/link";
import { BRAND } from "@/config/brand";
import { cn } from "@/components/cn";

type WordmarkProps = {
  className?: string;
};

export function Wordmark({ className }: WordmarkProps) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex min-h-11 items-center text-title-3 font-semibold tracking-tight text-ink",
        className,
      )}
    >
      {BRAND.name}
    </Link>
  );
}
