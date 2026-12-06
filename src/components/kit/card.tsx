import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/components/cn";
import { EmptyState } from "./empty-state";
import { InlineNotice } from "./inline-notice";

export type CardState =
  | { status: "ready" }
  | { status: "loading" }
  | { status: "empty"; title: string; body: string; action?: ReactNode }
  | { status: "error"; message: ReactNode; action?: ReactNode };

type CardProps = {
  state?: CardState;
  children?: ReactNode;
  className?: string;
  emptyHeadingLevel?: "h2" | "h3";
};

// Flat surface with a hairline border and no shadow (FES-001 DR-05, DR-28).
export function Card({ state = { status: "ready" }, children, className, emptyHeadingLevel = "h2" }: CardProps) {
  return (
    <section
      aria-busy={state.status === "loading" || undefined}
      className={cn("rounded-xl border border-line bg-surface", className)}
    >
      {state.status === "ready" ? <div className="p-4 sm:p-6">{children}</div> : null}
      {state.status === "loading" ? (
        <div className="flex flex-col gap-3 p-4 sm:p-6">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : null}
      {state.status === "empty" ? (
        <EmptyState title={state.title} body={state.body} action={state.action} headingLevel={emptyHeadingLevel} />
      ) : null}
      {state.status === "error" ? (
        <div className="p-4 sm:p-6">
          <InlineNotice tone="error" action={state.action}>
            {state.message}
          </InlineNotice>
        </div>
      ) : null}
    </section>
  );
}
