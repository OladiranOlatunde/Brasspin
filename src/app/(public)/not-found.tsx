import Link from "next/link";
import { OFFERS_COPY as copy } from "@/components/copy/offers";
import { EmptyState } from "@/components/kit/empty-state";
import { buttonStyles } from "@/components/ui/button-styles";

// A missing page always offers a next step (FES-001 ER-16).
export default function PublicNotFound() {
  return (
    <main id="main">
      <EmptyState
        headingLevel="h1"
        title={copy["of.notfound.title"]}
        body={copy["of.notfound.body"]}
        action={
        <Link href="/offers" className={buttonStyles()}>
          {copy["of.notfound.action"]}
        </Link>
        }
      />
    </main>
  );
}
