import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { FirstRunPage } from "@/components/shell/first-run-page";

export const metadata: Metadata = { title: copy["nav.founder.offers"] };

export default function FounderOffersPage() {
  return (
    <FirstRunPage
      title={copy["nav.founder.offers"]}
      empty={{ title: copy["empty.founder.offers.title"], body: copy["empty.founder.offers.body"] }}
      action={{ href: "/founder/offers/new", label: copy["empty.founder.offers.action"] }}
    />
  );
}
