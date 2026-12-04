import { StatusIcon } from "@/components/status/status-icon";
import { STATUS_TONES, type StatusTone } from "@/components/status/status-tones";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/components/cn";
import { resolveStatusLabel } from "./status-badge-logic";

type StatusBadgeProps = {
  tone: StatusTone;
  label?: string;
  loading?: boolean;
  className?: string;
};

export function StatusBadge({ tone, label, loading = false, className }: StatusBadgeProps) {
  if (loading) return <Skeleton className={cn("h-6 w-24 rounded-full", className)} />;
  const spec = STATUS_TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center gap-1 rounded-full px-2 text-micro whitespace-nowrap",
        spec.chipClass,
        className,
      )}
    >
      <StatusIcon name={spec.icon} size={16} />
      {resolveStatusLabel(tone, label)}
    </span>
  );
}
