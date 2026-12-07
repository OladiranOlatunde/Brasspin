import type { ReactNode } from "react";
import { InboxIcon } from "@/components/icons/inbox-icon";
import { cn } from "@/components/cn";

type EmptyStateProps = {
  title: string;
  body: string;
  action?: ReactNode;
  icon?: ReactNode;
  headingLevel?: "h1" | "h2" | "h3";
  className?: string;
};

// FES-001 section 12.5: a reason, a promise and one action. One quiet icon, never an illustration.
export function EmptyState({
  title,
  body,
  action,
  icon,
  headingLevel: Heading = "h2",
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-start gap-4 p-6", className)}>
      <span className="flex size-16 items-center justify-center rounded-xl bg-sunken text-ink-muted">
        {icon ?? <InboxIcon size={40} />}
      </span>
      <div className="flex flex-col gap-2">
        <Heading className="text-title-2 font-semibold text-ink">{title}</Heading>
        <p className="max-w-prose text-body text-ink-soft">{body}</p>
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
