import type { Metadata } from "next";
import { SHELL_COPY as copy } from "@/components/copy/shell";
import { FirstRunPage } from "@/components/shell/first-run-page";

export const metadata: Metadata = { title: copy["nav.founder.deals"] };

export default function FounderDealsPage() {
  return (
    <FirstRunPage
      title={copy["nav.founder.deals"]}
      empty={{ title: copy["empty.founder.deals.title"], body: copy["empty.founder.deals.body"] }}
    />
  );
}
