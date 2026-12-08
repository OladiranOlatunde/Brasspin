import Link from "next/link";
import { AUTH_COPY as copy } from "@/components/copy/auth";
import { LockIcon } from "@/components/icons/lock-icon";
import { buttonStyles } from "@/components/ui/button-styles";

// The board link is offered only while the board exists (BOARD_ENABLED). Shown when AUTH_ENABLED is not "true" or the auth settings are invalid. A visitor never sees which.
export function SignInUnavailable({ boardOpen }: { boardOpen: boolean }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <span className="flex size-16 items-center justify-center rounded-xl bg-sunken text-ink-muted">
        <LockIcon size={40} />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-title-1 font-semibold text-ink">{copy["auth.off.title"]}</h1>
        <p className="max-w-prose text-body text-ink-soft">{copy["auth.off.body"]}</p>
      </div>
      {boardOpen ? (
        <Link href="/offers" className={buttonStyles()}>
          {copy["auth.off.action"]}
        </Link>
      ) : null}
    </div>
  );
}
