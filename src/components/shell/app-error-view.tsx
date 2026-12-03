"use client";

import Link from "next/link";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";

type AppErrorViewProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// FES-001 section 12.5: a headline, a retry, a link home and an error ID for support.
export function AppErrorView({ error, reset }: AppErrorViewProps) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 py-12">
      <h1 className="text-title-1 font-semibold text-ink">{copy["error.title"]}</h1>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={reset}>{copy["error.retry"]}</Button>
        <Link href="/" className={buttonStyles({ variant: "secondary" })}>
          {copy["error.home"]}
        </Link>
      </div>
      {error.digest ? (
        <p className="text-caption text-ink-muted">
          {copy["error.id"]} <span className="num">{error.digest}</span>
        </p>
      ) : null}
    </div>
  );
}
