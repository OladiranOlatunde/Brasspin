import Link from "next/link";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { SHELL_COPY } from "@/components/copy/shell";
import { EmptyState } from "@/components/kit/empty-state";
import { buttonStyles } from "@/components/ui/button-styles";

// A missing deal or deliverable always offers a next step (FES-001 ER-16).
export default function DeliverablesNotFound() {
  return (
    <EmptyState
      title={copy["dv.notfound.title"]}
      body={copy["dv.notfound.body"]}
      action={
        <Link href="/creator/deals" className={buttonStyles()}>
          {SHELL_COPY["nav.creator.deals"]}
        </Link>
      }
    />
  );
}
